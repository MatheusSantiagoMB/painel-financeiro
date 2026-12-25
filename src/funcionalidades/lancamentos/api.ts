import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getDocsFromServer, orderBy, query, where } from 'firebase/firestore'
import { type DadosLancamento, montarLancamentos } from '@/dominio/lancamentos'
import { apagar, colecao, criar, editar, gravar } from '@/lib/firebase'
import { esquemaLancamento, type Lancamento } from './esquema'

export function useLancamentosDoMes(uid: string, mes: string) {
  return useQuery({
    queryKey: ['lancamentos', uid, { mes }],
    queryFn: async (): Promise<Lancamento[]> => {
      const resposta = await getDocsFromServer(
        query(
          colecao(uid, 'lancamentos', esquemaLancamento),
          where('mes', '==', mes),
          orderBy('data', 'desc'),
        ),
      )
      // No mesmo dia, o que foi lançado por último vem primeiro.
      return resposta.docs
        .map((d) => d.data())
        .sort((a, b) => b.data.localeCompare(a.data) || b.criadoEm - a.criadoEm)
    },
  })
}

// Campos que só outras fases preenchem. As regras exigem todos.
const CAMPOS_DE_OUTRAS_FASES = {
  faturaMes: null,
  parcelamentoId: null,
  parcelaNumero: null,
  parcelaTotal: null,
  recorrenciaId: null,
  origem: 'manual',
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
    // Na edição de transferência, `id` é o transferenciaId: as pontas têm id derivado dele.
    mutationFn: ({ id, novo, dados }: { id: string; novo: boolean; dados: DadosLancamento }) =>
      gravar(async (t) => {
        const documentos = montarLancamentos(id, dados)
        if (novo) {
          await criar(
            t,
            uid,
            documentos.map((d) => ({
              nome: 'lancamentos' as const,
              id: d.id,
              campos: { ...CAMPOS_DE_OUTRAS_FASES, ...d.campos },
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
