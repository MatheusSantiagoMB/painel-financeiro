import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getDocs } from 'firebase/firestore/lite'
import { apagar, colecao, criar, editar, gravar, ler } from '@/lib/firebase'
import {
  type DadosGuardado,
  esquemaFoto,
  esquemaGuardado,
  type Foto,
  type Guardado,
} from './esquema'

export function useGuardados(uid: string) {
  return useQuery({
    queryKey: ['guardados', uid],
    queryFn: async (): Promise<Guardado[]> => {
      const { docs } = await getDocs(colecao(uid, 'guardados', esquemaGuardado))
      return docs.map((d) => d.data()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    },
  })
}

function useAtualizar(uid: string) {
  const cliente = useQueryClient()
  return () => cliente.invalidateQueries({ queryKey: ['guardados', uid] })
}

export function useSalvarGuardado(uid: string) {
  return useMutation({
    mutationFn: ({ id, novo, dados }: { id: string; novo: boolean; dados: DadosGuardado }) =>
      gravar(async (t) => {
        if (novo) await criar(t, uid, [{ nome: 'guardados', id, campos: dados }])
        else editar(t, uid, { nome: 'guardados', id, campos: dados })
      }),
    onSettled: useAtualizar(uid),
  })
}

export function useExcluirGuardado(uid: string) {
  return useMutation({
    mutationFn: (id: string) => gravar(async (t) => apagar(t, uid, 'guardados', id)),
    onSettled: useAtualizar(uid),
  })
}

/** Uma foto por mês, da mais antiga à mais nova. */
export function useFotos(uid: string) {
  return useQuery({
    queryKey: ['fotos', uid],
    queryFn: async (): Promise<Foto[]> => {
      const { docs } = await getDocs(colecao(uid, 'fotosMensais', esquemaFoto))
      return docs.map((d) => d.data()).sort((a, b) => a.id.localeCompare(b.id))
    },
  })
}

/**
 * Sem servidor, a foto do mês é tirada quando o app abre, e refeita se o valor mudou. A última do
 * mês é a que fica. Falhar não atrapalha: a próxima abertura tenta de novo.
 */
export function useTirarFoto(uid: string, mes: string, patrimonioCentavos: number | null) {
  const cliente = useQueryClient()
  useQuery({
    queryKey: ['foto-tirada', uid, mes, patrimonioCentavos],
    enabled: patrimonioCentavos !== null,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    queryFn: async () => {
      let mudou = false
      await gravar(async (t) => {
        const atual = await ler(t, uid, 'fotosMensais', mes, esquemaFoto)
        mudou = atual?.patrimonioCentavos !== patrimonioCentavos
        if (mudou) {
          await criar(t, uid, [{ nome: 'fotosMensais', id: mes, campos: { patrimonioCentavos } }])
        }
      })
      if (mudou) {
        cliente.invalidateQueries({ queryKey: ['fotos', uid] })
        // Se o valor voltar ao de antes, a foto precisa ser tirada outra vez.
        cliente.removeQueries({
          queryKey: ['foto-tirada', uid],
          predicate: (q) => q.queryKey[3] !== patrimonioCentavos,
        })
      }
      return mudou
    },
  })
}
