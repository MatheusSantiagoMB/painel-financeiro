import { z } from 'zod'
import type { Documento } from '@/dominio/arquivo'

export const COLECOES = [
  'contas',
  'categorias',
  'orcamentos',
  'recorrencias',
  'metas',
  'movimentos',
  'devedores',
  'dividas',
  'recebimentos',
  'guardados',
  'fotosMensais',
  'lancamentos',
] as const
export type ColecaoDoArquivo = (typeof COLECOES)[number]

/** Quem monta a tela entrega o esquema de cada coleção, que mora na funcionalidade dona dela. */
export type Esquemas = Record<ColecaoDoArquivo, z.ZodType<Record<string, unknown>>>

const id = z.string().regex(/^[\w-]{1,100}$/)

/** Muitos anos de uso. Mais que isso não é uma cópia deste app. */
const LIMITE = 50_000

export const FORMATO = { formato: 'painel-financeiro', versao: 1 } as const

const esquemaArquivo = z.object({
  formato: z.literal('painel-financeiro'),
  versao: z.literal(1),
  documentos: z
    .array(
      z.object({
        colecao: z.enum(COLECOES),
        id,
        /** Só nos valores guardados: de qual meta são. */
        metaId: id.optional(),
        campos: z.record(z.string(), z.unknown()),
      }),
    )
    .min(1)
    .max(LIMITE),
})

/** Lê e confere o arquivo inteiro. Um registro errado recusa tudo: nada entra pela metade. */
export function lerArquivo(texto: string, esquemas: Esquemas): Documento[] {
  let json: unknown
  try {
    json = JSON.parse(texto)
  } catch {
    throw new Error('Este arquivo não é de dados do painel.')
  }
  const arquivo = esquemaArquivo.safeParse(json)
  if (!arquivo.success) throw new Error('Este arquivo não é de dados do painel.')
  const chaves = new Set<string>()
  return arquivo.data.documentos.map((d, i) => {
    const lido = esquemas[d.colecao].safeParse({
      ...d.campos,
      id: d.id,
      criadoEm: 0,
      atualizadoEm: 0,
    })
    const colecao = d.colecao === 'movimentos' ? `metas/${d.metaId}/movimentos` : d.colecao
    const chave = `${colecao}/${d.id}`
    const semMeta = d.colecao === 'movimentos' && !d.metaId
    if (!lido.success || semMeta || chaves.has(chave)) {
      throw new Error(
        `O registro ${i + 1} do arquivo (${d.colecao}) está errado. Nada foi trazido.`,
      )
    }
    chaves.add(chave)
    const { id: _id, criadoEm: _criado, atualizadoEm: _atualizado, ...campos } = lido.data
    return { colecao, id: d.id, campos }
  })
}
