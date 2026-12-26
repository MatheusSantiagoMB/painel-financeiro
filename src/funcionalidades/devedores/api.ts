import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getDocs, query, where } from 'firebase/firestore/lite'
import type { comoLancamentos } from '@/dominio/devedores'
import { CAMPOS_DE_OUTRAS_FASES } from '@/dominio/lancamentos'
import { apagar, colecao, criar, editar, exigir, gravar } from '@/lib/firebase'
import {
  type DadosDevedor,
  type DadosDivida,
  type DadosRecebimento,
  type Devedor,
  esquemaDevedor,
  esquemaDivida,
  esquemaRecebimento,
} from './esquema'

/** São poucos registros por mês: vêm todos, já juntos por pessoa. */
export function useDevedores(uid: string) {
  return useQuery({
    queryKey: ['devedores', uid],
    queryFn: async (): Promise<Devedor[]> => {
      const [pessoas, dividas, recebimentos] = await Promise.all([
        getDocs(colecao(uid, 'devedores', esquemaDevedor)),
        getDocs(colecao(uid, 'dividas', esquemaDivida)),
        getDocs(colecao(uid, 'recebimentos', esquemaRecebimento)),
      ])
      const todasDividas = dividas.docs.map((d) => d.data())
      const todosRecebimentos = recebimentos.docs.map((d) => d.data())
      return pessoas.docs
        .map((d) => d.data())
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        .map(({ id, nome }) => ({
          id,
          nome,
          dividas: todasDividas
            .filter((d) => d.devedorId === id)
            .sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR')),
          recebimentos: todosRecebimentos
            .filter((r) => r.devedorId === id)
            .sort((a, b) => b.data.localeCompare(a.data) || b.criadoEm - a.criadoEm),
        }))
    },
  })
}

function useAtualizar(uid: string) {
  const cliente = useQueryClient()
  return () => cliente.invalidateQueries({ queryKey: ['devedores', uid] })
}

export function useSalvarDevedor(uid: string) {
  return useMutation({
    mutationFn: ({ id, novo, dados }: { id: string; novo: boolean; dados: DadosDevedor }) =>
      gravar(async (t) => {
        if (novo) await criar(t, uid, [{ nome: 'devedores', id, campos: dados }])
        else editar(t, uid, { nome: 'devedores', id, campos: dados })
      }),
    onSettled: useAtualizar(uid),
  })
}

/** Leva junto as compras e os recebimentos da pessoa, relidos agora. */
export function useExcluirDevedor(uid: string) {
  return useMutation({
    mutationFn: async (id: string) => {
      const [dividas, recebimentos] = await Promise.all([
        getDocs(query(colecao(uid, 'dividas', esquemaDivida), where('devedorId', '==', id))),
        getDocs(
          query(colecao(uid, 'recebimentos', esquemaRecebimento), where('devedorId', '==', id)),
        ),
      ])
      await gravar(async (t) => {
        for (const d of dividas.docs) apagar(t, uid, 'dividas', d.id)
        for (const r of recebimentos.docs) apagar(t, uid, 'recebimentos', r.id)
        apagar(t, uid, 'devedores', id)
      })
    },
    onSettled: useAtualizar(uid),
  })
}

interface Anotar<T> {
  id: string
  devedorId: string
  novo: boolean
  dados: T
}

function useAnotar<T extends DadosDivida | DadosRecebimento>(
  uid: string,
  nome: 'dividas' | 'recebimentos',
) {
  return useMutation({
    mutationFn: ({ id, devedorId, novo, dados }: Anotar<T>) =>
      gravar(async (t) => {
        await exigir(t, uid, 'devedores', devedorId, esquemaDevedor)
        const campos = { ...dados, devedorId }
        if (novo) await criar(t, uid, [{ nome, id, campos }])
        else editar(t, uid, { nome, id, campos })
      }),
    onSettled: useAtualizar(uid),
  })
}

export const useSalvarDivida = (uid: string) => useAnotar<DadosDivida>(uid, 'dividas')
export const useSalvarRecebimento = (uid: string) =>
  useAnotar<DadosRecebimento>(uid, 'recebimentos')

/** A compra e a lista mudam juntas: ela sai de um lado e entra no outro na mesma gravação. */
function useAtualizarOsDois(uid: string) {
  const cliente = useQueryClient()
  return () => {
    for (const chave of ['devedores', 'lancamentos', 'saldos']) {
      cliente.invalidateQueries({ queryKey: [chave, uid] })
    }
  }
}

export interface Passar {
  /** Os gastos que deixam de ser meus. Vazio quando a compra é nova. */
  lancamentos: string[]
  dividas: { id: string; campos: Omit<DadosDivida, 'contaId'> & { contaId: string } }[]
  pessoa: { id: string; nome: string; nova: boolean }
}

/** A compra é de outra pessoa: deixa de ser gasto e vira valor a receber. */
export function usePassarCompra(uid: string) {
  return useMutation({
    mutationFn: ({ lancamentos, dividas, pessoa: { id: devedorId, nome, nova } }: Passar) =>
      gravar(async (t) => {
        if (!nova) await exigir(t, uid, 'devedores', devedorId, esquemaDevedor)
        await criar(t, uid, [
          ...(nova ? [{ nome: 'devedores' as const, id: devedorId, campos: { nome } }] : []),
          ...dividas.map(({ id, campos }) => ({
            nome: 'dividas' as const,
            id,
            campos: { ...campos, devedorId },
          })),
        ])
        for (const id of lancamentos) apagar(t, uid, 'lancamentos', id)
      }),
    onSettled: useAtualizarOsDois(uid),
  })
}

/** A compra era minha: deixa de ser valor a receber e vira gasto. */
export function useAssumirCompra(uid: string) {
  return useMutation({
    mutationFn: (alvo: { divida: string; lancamentos: ReturnType<typeof comoLancamentos> }) =>
      gravar(async (t) => {
        await criar(
          t,
          uid,
          alvo.lancamentos.map(({ id, campos }) => ({
            nome: 'lancamentos' as const,
            id,
            campos: { ...CAMPOS_DE_OUTRAS_FASES, origem: 'manual', ...campos },
          })),
        )
        apagar(t, uid, 'dividas', alvo.divida)
      }),
    onSettled: useAtualizarOsDois(uid),
  })
}

export function useExcluirAnotacao(uid: string) {
  return useMutation({
    mutationFn: ({ nome, id }: { nome: 'dividas' | 'recebimentos'; id: string }) =>
      gravar(async (t) => apagar(t, uid, nome, id)),
    onSettled: useAtualizar(uid),
  })
}
