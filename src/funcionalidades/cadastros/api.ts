import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  collection,
  getAggregateFromServer,
  getDocsFromServer,
  query,
  sum,
  where,
} from 'firebase/firestore'
import { colecao, criar, editar, firebase, gravar } from '@/lib/firebase'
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
      const resposta = await getDocsFromServer(colecao(uid, 'contas', esquemaConta))
      return resposta.docs.map((d) => d.data()).sort(porNome)
    },
  })
}

export function useCategorias(uid: string) {
  return useQuery({
    queryKey: ['categorias', uid],
    queryFn: async (): Promise<Categoria[]> => {
      const resposta = await getDocsFromServer(colecao(uid, 'categorias', esquemaCategoria))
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
          const soma = await getAggregateFromServer(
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
  ...dados,
  moeda: 'BRL',
  limiteCentavos: null,
  diaFechamento: null,
  diaVencimento: null,
  arquivada: false,
})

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
        if (nova) await criar(t, uid, [{ nome: 'contas', id, campos: contaNova(dados) }])
        else editar(t, uid, { nome: 'contas', id, campos: dados })
      }),
    onSettled: () => cliente.invalidateQueries({ queryKey: ['contas', uid] }),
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
