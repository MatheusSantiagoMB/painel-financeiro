import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getDocs, query, where } from 'firebase/firestore/lite'
import { type Documento, type Existente, juntar, nomeDoDocumento } from '@/dominio/arquivo'
import { type Colecao, colecao, criar, gravar } from '@/lib/firebase'
import type { ColecaoDoArquivo, Esquemas } from './esquema'

const COM_NOME = [
  'contas',
  'categorias',
  'orcamentos',
  'recorrencias',
  'metas',
  'devedores',
] as const

async function lerExistentes(
  uid: string,
  documentos: Documento[],
  esquemas: Esquemas,
): Promise<Existente[]> {
  const meses = [
    ...new Set(documentos.filter((d) => d.colecao === 'lancamentos').map((d) => d.campos.mes)),
  ]
  const ler = async (nome: ColecaoDoArquivo & Colecao, mes?: unknown) => {
    const origem = colecao(uid, nome, esquemas[nome])
    const { docs } = await getDocs(mes ? query(origem, where('mes', '==', mes)) : origem)
    return docs.map((d) => ({
      colecao: nome,
      id: d.id,
      nome: nomeDoDocumento({ colecao: nome, campos: d.data() }),
    }))
  }
  const listas = await Promise.all([
    ...COM_NOME.map((nome) => ler(nome)),
    ...meses.map((mes) => ler('lancamentos', mes)),
  ])
  return listas.flat()
}

/** Compara com o que está no banco agora, sem gravar nada. */
export function useConferirArquivo(uid: string, esquemas: Esquemas) {
  return useMutation({
    mutationFn: async (ler: () => Promise<Documento[]>) => {
      const documentos = await ler()
      return juntar(documentos, await lerExistentes(uid, documentos, esquemas))
    },
  })
}

export function useTrazer(uid: string) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (novos: Documento[]) =>
      gravar((t) =>
        criar(
          t,
          uid,
          novos.map((d) => ({
            // Os nomes saem de COLECOES, conferidos em lerArquivo().
            nome: d.colecao as Colecao,
            id: d.id,
            campos: d.campos,
            seExistir: 'manter' as const,
          })),
        ),
      ),
    onSettled: () => cliente.invalidateQueries(),
  })
}
