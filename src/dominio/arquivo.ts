// Regras de docs/dominio.md, seção "Trazer dados de um arquivo".
import { formatarData } from './datas'
import { centavosParaCampo } from './dinheiro'
import { semAcento } from './texto'

export interface Documento {
  colecao: string
  id: string
  campos: Record<string, unknown>
}

export interface Existente {
  colecao: string
  id: string
  /** Nulo no que não se reconhece pelo nome, como os lançamentos. */
  nome: string | null
}

const REFERENCIAS = { contaId: 'contas', categoriaId: 'categorias', devedorId: 'devedores' }

const chave = (colecao: string, id: string) => `${colecao}/${id}`

/** O nome que a pessoa vê, para reconhecer o que ela já criou à mão. */
export function nomeDoDocumento({ colecao, campos }: Omit<Documento, 'id'>): string | null {
  if (colecao === 'recorrencias') return String(campos.descricao)
  return ['contas', 'categorias', 'metas', 'devedores', 'guardados'].includes(colecao)
    ? String(campos.nome)
    : null
}

/** O dono de um registro que não vive sozinho: a meta do valor guardado, a pessoa da compra. */
function donoDe({ colecao, campos }: Documento): string | null {
  if (colecao.startsWith('metas/')) return colecao.split('/').slice(0, 2).join('/')
  return typeof campos.devedorId === 'string' ? chave('devedores', campos.devedorId) : null
}

export interface Juncao {
  novos: Documento[]
  /** Quantos já estavam no app. Eles nunca mudam. */
  mantidos: number
  /** Quantos apontam para algo que não está no arquivo nem no app. */
  soltos: number
}

/**
 * Decide o que entra sem mexer no que já existe. É igual o que tem o mesmo id ou, no mesmo tipo,
 * o mesmo nome; quem apontava para o do arquivo passa a apontar para o do app.
 */
export function juntar(arquivo: readonly Documento[], existentes: readonly Existente[]): Juncao {
  const ids = new Set(existentes.map((e) => chave(e.colecao, e.id)))
  const porNome = new Map(
    existentes.flatMap((e) =>
      e.nome === null ? [] : [[chave(e.colecao, semAcento(e.nome)), e.id] as const],
    ),
  )
  const idNoApp = new Map<string, string>()
  for (const d of arquivo) {
    const nome = nomeDoDocumento(d)
    const igual = ids.has(chave(d.colecao, d.id))
      ? d.id
      : nome !== null && porNome.get(chave(d.colecao, semAcento(nome)))
    if (igual) idNoApp.set(chave(d.colecao, d.id), igual)
  }
  const conhecidos = new Set([...ids, ...arquivo.map((d) => chave(d.colecao, d.id))])

  const novos: Documento[] = []
  let soltos = 0
  for (const d of arquivo) {
    const dono = donoDe(d)
    // Meta ou pessoa criada à mão com o mesmo nome fica como está: somar de novo dobraria o valor.
    // Com o mesmo id é a mesma, e entra o que faltou, como depois de uma queda de conexão.
    const outroDono = dono !== null && idNoApp.has(dono) && !ids.has(dono)
    if (idNoApp.has(chave(d.colecao, d.id)) || outroDono) continue
    const campos = { ...d.campos }
    let solto = dono !== null && !conhecidos.has(dono)
    for (const [campo, colecao] of Object.entries(REFERENCIAS)) {
      const id = campos[campo]
      if (typeof id !== 'string') continue
      if (!conhecidos.has(chave(colecao, id))) solto = true
      campos[campo] = idNoApp.get(chave(colecao, id)) ?? id
    }
    if (Array.isArray(campos.categoriasFora)) {
      campos.categoriasFora = campos.categoriasFora.map(
        (id) => idNoApp.get(chave('categorias', String(id))) ?? id,
      )
    }
    if (solto) soltos++
    novos.push({ ...d, campos })
  }
  return { novos, mantidos: arquivo.length - novos.length, soltos }
}

/** Campo de CSV. Texto que uma planilha leria como fórmula ganha um apóstrofo na frente. */
export function campoDeCsv(texto: string): string {
  const seguro = /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto
  return /[";\n\r]/.test(seguro) ? `"${seguro.replaceAll('"', '""')}"` : seguro
}

interface LancamentoDoCsv {
  data: string
  descricao: string
  valorCentavos: number
  contaId: string
  categoriaId: string | null
}

type Nomes = readonly { id: string; nome: string }[]

/** Lançamentos para abrir em planilha: separador `;` e vírgula nos centavos. */
export function csvDosLancamentos(
  lancamentos: readonly LancamentoDoCsv[],
  contas: Nomes,
  categorias: Nomes,
): string {
  const nome = (lista: Nomes, id: string | null) => lista.find((i) => i.id === id)?.nome ?? ''
  const linhas = [...lancamentos]
    .sort((a, b) => a.data.localeCompare(b.data))
    .map((l) => {
      const valor = `${l.valorCentavos < 0 ? '-' : ''}${centavosParaCampo(l.valorCentavos)}`
      const textos = [l.descricao, nome(categorias, l.categoriaId), nome(contas, l.contaId)]
      return [formatarData(l.data), ...textos.map(campoDeCsv), valor].join(';')
    })
  return ['Data;Descrição;Categoria;Conta;Valor', ...linhas].join('\r\n')
}
