import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getDocs, query, where } from 'firebase/firestore/lite'
import { type Documento, type Existente, juntar, nomeDoDocumento } from '@/dominio/arquivo'
import { apagar, type Colecao, colecao, criar, gravar } from '@/lib/firebase'
import { COLECOES, type ColecaoDoArquivo, type Esquemas } from './esquema'

const INTEIRAS = [
  'contas',
  'categorias',
  'orcamentos',
  'recorrencias',
  'metas',
  'devedores',
  'dividas',
  'recebimentos',
  'guardados',
  'fotosMensais',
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
  const guardados = [...new Set(documentos.map((d) => d.colecao))].filter((c) =>
    c.startsWith('metas/'),
  )
  const listas = await Promise.all([
    ...guardados.map(async (nome) => {
      const { docs } = await getDocs(colecao(uid, nome as Colecao, esquemas.movimentos))
      return docs.map((d): Existente => ({ colecao: nome, id: d.id, nome: null }))
    }),
    ...INTEIRAS.map((nome) => ler(nome)),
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

const POR_VEZ = 400

function emPartes<T>(itens: readonly T[]): T[][] {
  return Array.from({ length: Math.ceil(itens.length / POR_VEZ) }, (_, i) =>
    itens.slice(i * POR_VEZ, (i + 1) * POR_VEZ),
  )
}

/** Se cair no meio, repetir continua de onde parou: o que já entrou é mantido. */
export function useTrazer(uid: string) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: async (novos: Documento[]) => {
      for (const parte of emPartes(novos)) {
        await gravar((t) =>
          criar(
            t,
            uid,
            parte.map((d) => ({
              // Os nomes saem de COLECOES, conferidos em lerArquivo().
              nome: d.colecao as Colecao,
              id: d.id,
              campos: d.campos,
              seExistir: 'manter' as const,
            })),
          ),
        )
      }
    },
    onSettled: () => cliente.invalidateQueries(),
  })
}

export interface DocumentoDaCopia {
  colecao: ColecaoDoArquivo
  id: string
  metaId?: string
  campos: Record<string, unknown>
}

/** Tudo do painel da pessoa, lido agora. A área Casa é de todos e não entra. */
export async function lerTudo(uid: string, esquemas: Esquemas): Promise<DocumentoDaCopia[]> {
  const ler = async (nome: Colecao, colecaoDoArquivo: ColecaoDoArquivo, metaId?: string) => {
    const { docs } = await getDocs(colecao(uid, nome, esquemas[colecaoDoArquivo]))
    return docs.map((d): DocumentoDaCopia => {
      const { id: _id, criadoEm: _criado, atualizadoEm: _atualizado, ...campos } = d.data()
      return { colecao: colecaoDoArquivo, id: d.id, ...(metaId && { metaId }), campos }
    })
  }
  const listas = await Promise.all(
    COLECOES.map((nome) => (nome === 'movimentos' ? [] : ler(nome, nome))),
  )
  const tudo = listas.flat()
  const guardados = await Promise.all(
    tudo
      .filter((d) => d.colecao === 'metas')
      .map((meta) => ler(`metas/${meta.id}/movimentos`, 'movimentos', meta.id)),
  )
  return [...tudo, ...guardados.flat()]
}

export function useLerTudo(uid: string, esquemas: Esquemas) {
  return useMutation({ mutationFn: () => lerTudo(uid, esquemas) })
}

/** Apaga o painel da pessoa. As contas saem por último: se cair no meio, dá para repetir. */
export function useApagarTudo(uid: string, esquemas: Esquemas) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const tudo = await lerTudo(uid, esquemas)
      const contas = tudo.filter((d) => d.colecao === 'contas')
      const outros = tudo.filter((d) => d.colecao !== 'contas')
      // Os valores guardados antes das metas: sem a meta, não daria para achá-los de novo.
      outros.sort((a, b) => Number(b.colecao === 'movimentos') - Number(a.colecao === 'movimentos'))
      await gravar(async (t) => apagar(t, uid, 'preferencias', 'casa'))
      for (const parte of [...emPartes(outros), ...emPartes(contas)]) {
        await gravar(async (t) => {
          for (const d of parte) {
            const nome = d.colecao === 'movimentos' ? `metas/${d.metaId}/movimentos` : d.colecao
            apagar(t, uid, nome as Colecao, d.id)
          }
        })
      }
    },
    onSettled: () => cliente.invalidateQueries(),
  })
}
