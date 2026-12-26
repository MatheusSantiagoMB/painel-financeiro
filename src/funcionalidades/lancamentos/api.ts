import {
  queryOptions,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { getDocs, orderBy, query, where } from 'firebase/firestore/lite'
import { type Escopo, parcelasDoEscopo } from '@/dominio/cartao'
import { CAMPOS_DE_OUTRAS_FASES, type CamposLancamento } from '@/dominio/lancamentos'
import { apagar, colecao, criar, editar, gravar } from '@/lib/firebase'
import { esquemaLancamento, type Lancamento } from './esquema'

// No mesmo dia, o que foi lançado por último vem primeiro.
const doMaisNovo = (lancamentos: Lancamento[]) =>
  lancamentos.sort((a, b) => b.data.localeCompare(a.data) || b.criadoEm - a.criadoEm)

const opcoesDoMes = (uid: string, mes: string) =>
  queryOptions({
    queryKey: ['lancamentos', uid, { mes }],
    queryFn: async (): Promise<Lancamento[]> => {
      const resposta = await getDocs(
        query(
          colecao(uid, 'lancamentos', esquemaLancamento),
          where('mes', '==', mes),
          orderBy('data', 'desc'),
        ),
      )
      return doMaisNovo(resposta.docs.map((d) => d.data()))
    },
  })

export const useLancamentosDoMes = (uid: string, mes: string) => useQuery(opcoesDoMes(uid, mes))

/** Uma consulta por mês: as outras telas já trouxeram parte deles. */
export const useLancamentosDosMeses = (uid: string, meses: string[]) =>
  useQueries({ queries: meses.map((mes) => opcoesDoMes(uid, mes)) })

const opcoesDaFatura = (uid: string, contaId: string, faturaMes: string) =>
  queryOptions({
    queryKey: ['lancamentos', uid, { contaId, faturaMes }],
    queryFn: async (): Promise<Lancamento[]> => {
      const resposta = await getDocs(
        query(
          colecao(uid, 'lancamentos', esquemaLancamento),
          where('contaId', '==', contaId),
          where('faturaMes', '==', faturaMes),
          orderBy('data', 'desc'),
        ),
      )
      return doMaisNovo(resposta.docs.map((d) => d.data()))
    },
  })

export const useFatura = (uid: string, contaId: string, faturaMes: string) =>
  useQuery(opcoesDaFatura(uid, contaId, faturaMes))

export const useFaturas = (uid: string, faturas: { contaId: string; faturaMes: string }[]) =>
  useQueries({ queries: faturas.map((f) => opcoesDaFatura(uid, f.contaId, f.faturaMes)) })

/** O que já está nas faturas deste mês em diante, em todos os cartões. */
export const useFaturasAPartirDe = (uid: string, mes: string) =>
  useQuery({
    queryKey: ['lancamentos', uid, { faturasAPartirDe: mes }],
    queryFn: async (): Promise<Lancamento[]> => {
      const resposta = await getDocs(
        query(colecao(uid, 'lancamentos', esquemaLancamento), where('faturaMes', '>=', mes)),
      )
      return resposta.docs.map((d) => d.data())
    },
  })

/** As parcelas da mesma compra que a mudança alcança, lidas agora. */
export async function buscarParcelas(
  uid: string,
  { parcelamentoId, parcelaNumero }: Lancamento,
  escopo: Escopo,
): Promise<Lancamento[]> {
  const resposta = await getDocs(
    query(
      colecao(uid, 'lancamentos', esquemaLancamento),
      where('parcelamentoId', '==', parcelamentoId),
    ),
  )
  return parcelasDoEscopo(
    resposta.docs.map((d) => d.data()),
    parcelaNumero ?? 1,
    escopo,
  )
}

export interface DocumentoDoLancamento {
  id: string
  campos: Partial<CamposLancamento> & { faturaMes?: string | null }
}

// Também depois de erro: a gravação pode ter chegado ao servidor sem a resposta voltar.
function useAtualizarDepois(uid: string) {
  const cliente = useQueryClient()
  return () => {
    cliente.invalidateQueries({ queryKey: ['lancamentos', uid] })
    cliente.invalidateQueries({ queryKey: ['saldos', uid] })
  }
}

export function useSalvarLancamento(uid: string) {
  return useMutation({
    /** Os documentos vêm prontos do domínio. Na edição, só os campos que mudam. */
    mutationFn: ({ novo, documentos }: { novo: boolean; documentos: DocumentoDoLancamento[] }) =>
      gravar(async (t) => {
        if (novo) {
          await criar(
            t,
            uid,
            documentos.map((d) => ({
              nome: 'lancamentos' as const,
              id: d.id,
              campos: { ...CAMPOS_DE_OUTRAS_FASES, origem: 'manual', ...d.campos },
            })),
          )
        } else {
          for (const d of documentos) editar(t, uid, { nome: 'lancamentos', ...d })
        }
      }),
    onSettled: useAtualizarDepois(uid),
  })
}

export function useExcluirLancamentos(uid: string) {
  return useMutation({
    mutationFn: (lancamentos: Lancamento[]) =>
      gravar(async (t) => {
        for (const { id } of lancamentos) apagar(t, uid, 'lancamentos', id)
      }),
    onSettled: useAtualizarDepois(uid),
  })
}

/** Desfaz a exclusão com o mesmo id. A hora de criação é a nova, porque as regras exigem. */
export function useRestaurarLancamentos(uid: string) {
  return useMutation({
    mutationFn: (lancamentos: Lancamento[]) =>
      gravar((t) =>
        criar(
          t,
          uid,
          lancamentos.map(({ id, criadoEm: _criado, atualizadoEm: _atualizado, ...campos }) => ({
            nome: 'lancamentos' as const,
            id,
            campos,
            seExistir: 'manter' as const,
          })),
        ),
      ),
    onSettled: useAtualizarDepois(uid),
  })
}
