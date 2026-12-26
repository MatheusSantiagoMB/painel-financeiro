import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  collection,
  getAggregate,
  getDocs,
  limit,
  orderBy,
  query,
  sum,
  where,
} from 'firebase/firestore/lite'
import { z } from 'zod'
import {
  type DiasDoCartao,
  diasDoCartao,
  faturaDaCompra,
  faturaDepoisDaTroca,
  mudaOMesDasFaturas,
} from '@/dominio/cartao'
import { dataDeHoje } from '@/lib/agora'
import { colecao, criar, editar, exigir, firebase, gravar } from '@/lib/firebase'
import { CATEGORIAS_INICIAIS } from './categoriasIniciais'
import {
  type Categoria,
  type Conta,
  type DadosCategoria,
  type DadosConta,
  esquemaCategoria,
  esquemaConta,
} from './esquema'

const porNome = (a: { nome: string }, b: { nome: string }) => a.nome.localeCompare(b.nome, 'pt-BR')

export function useContas(uid: string) {
  return useQuery({
    queryKey: ['contas', uid],
    queryFn: async (): Promise<Conta[]> => {
      const resposta = await getDocs(colecao(uid, 'contas', esquemaConta))
      return resposta.docs.map((d) => d.data()).sort(porNome)
    },
  })
}

export function useCategorias(uid: string) {
  return useQuery({
    queryKey: ['categorias', uid],
    queryFn: async (): Promise<Categoria[]> => {
      const resposta = await getDocs(colecao(uid, 'categorias', esquemaCategoria))
      return resposta.docs.map((d) => d.data()).sort(porNome)
    },
  })
}

/** Saldo de cada conta até hoje. O servidor soma; os lançamentos não são lidos um a um. */
export function useSaldos(uid: string, contas: Conta[], hoje: string) {
  return useQuery({
    queryKey: ['saldos', uid, { hoje, contas: contas.map((c) => [c.id, c.saldoInicialCentavos]) }],
    queryFn: async (): Promise<Record<string, number>> => {
      const lancamentos = collection(firebase().db, 'usuarios', uid, 'lancamentos')
      const saldos = await Promise.all(
        contas.map(async (conta) => {
          const soma = await getAggregate(
            query(lancamentos, where('contaId', '==', conta.id), where('data', '<=', hoje)),
            { movimento: sum('valorCentavos') },
          )
          return [conta.id, conta.saldoInicialCentavos + soma.data().movimento] as const
        }),
      )
      return Object.fromEntries(saldos)
    },
  })
}

const contaNova = (dados: DadosConta) => ({
  saldoInicialCentavos: 0,
  limiteCentavos: null,
  diaFechamento: null,
  diaVencimento: null,
  ...dados,
  moeda: 'BRL',
  arquivada: false,
})

const comId = z.object({ id: z.string() })

async function temCompras(uid: string, contaId: string) {
  const listas = await Promise.all(
    (['lancamentos', 'dividas'] as const).map((nome) =>
      getDocs(query(colecao(uid, nome, comId), where('contaId', '==', contaId), limit(1))),
    ),
  )
  return listas.some((l) => !l.empty)
}

/** Só o que é preciso para mudar uma compra de fatura. */
const esquemaDaCompra = z.object({
  id: z.string(),
  tipo: z.string(),
  data: z.string(),
  origem: z.string(),
})

/**
 * As compras das faturas abertas e futuras, com a fatura que passam a ter. O que veio do arquivo
 * do banco fica: lá, a fatura é a que o banco disse.
 */
async function comprasQueMudam(uid: string, id: string, cartao: DiasDoCartao) {
  const { docs } = await getDocs(
    query(
      colecao(uid, 'lancamentos', esquemaDaCompra),
      where('contaId', '==', id),
      where('faturaMes', '>=', faturaDaCompra(dataDeHoje(), cartao)),
      orderBy('faturaMes'),
      orderBy('data', 'desc'),
    ),
  )
  return docs
    .map((d) => d.data())
    .filter((c) => c.tipo !== 'transferencia' && c.origem !== 'importacao')
}

export function usePrimeiroAcesso(uid: string) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: DadosConta }) =>
      gravar((t) =>
        criar(t, uid, [
          { nome: 'contas', id, campos: contaNova(dados) },
          ...CATEGORIAS_INICIAIS.map(({ id: idCategoria, ...campos }) => ({
            nome: 'categorias' as const,
            id: idCategoria,
            campos: { ...campos, arquivada: false },
            // Outro aparelho pode ter começado antes e já mudado a categoria.
            seExistir: 'manter' as const,
          })),
        ]),
      ),
    onSettled: async () => {
      await cliente.invalidateQueries({ queryKey: ['categorias', uid] })
      await cliente.invalidateQueries({ queryKey: ['contas', uid] })
    },
  })
}

interface Salvar<T> {
  id: string
  nova: boolean
  dados: T
}

export function useSalvarConta(uid: string) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ id, nova, dados }: Salvar<DadosConta>) =>
      gravar(async (t) => {
        if (nova) {
          await criar(t, uid, [{ nome: 'contas', id, campos: contaNova(dados) }])
          return
        }
        const atual = await exigir(t, uid, 'contas', id, esquemaConta)
        const antes = diasDoCartao(atual)
        editar(t, uid, { nome: 'contas', id, campos: dados })
        if (dados.tipo !== 'cartao' || !antes) return
        if (
          antes.diaFechamento === dados.diaFechamento &&
          antes.diaVencimento === dados.diaVencimento
        ) {
          return
        }
        if (mudaOMesDasFaturas(antes, dados) && (await temCompras(uid, id))) {
          throw Object.assign(new Error('A troca mudaria o mês das faturas'), {
            code: 'cartao/muda-o-mes',
          })
        }
        for (const compra of await comprasQueMudam(uid, id, antes)) {
          const faturaMes = faturaDepoisDaTroca(compra.data, antes, dados, dataDeHoje())
          editar(t, uid, { nome: 'lancamentos', id: compra.id, campos: { faturaMes } })
        }
      }),
    onSettled: () => {
      cliente.invalidateQueries({ queryKey: ['contas', uid] })
      cliente.invalidateQueries({ queryKey: ['lancamentos', uid] })
    },
  })
}

export function useSalvarCategoria(uid: string) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ id, nova, dados }: Salvar<DadosCategoria>) =>
      gravar(async (t) => {
        if (nova) {
          await criar(t, uid, [{ nome: 'categorias', id, campos: { ...dados, arquivada: false } }])
        } else {
          editar(t, uid, { nome: 'categorias', id, campos: dados })
        }
      }),
    onSettled: () => cliente.invalidateQueries({ queryKey: ['categorias', uid] }),
  })
}

export function useArquivar(uid: string, nome: 'contas' | 'categorias') {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ id, arquivada }: { id: string; arquivada: boolean }) =>
      gravar(async (t) => editar(t, uid, { nome, id, campos: { arquivada } })),
    onSettled: () => cliente.invalidateQueries({ queryKey: [nome, uid] }),
  })
}
