// Abre a fatura no próprio navegador. O arquivo não é enviado a lugar nenhum.
import {
  chavesDosItens,
  ehDoSantander,
  type FaturaLida,
  type ItemLido,
  lerCsvDoC6,
  lerSantander,
  type TextoDoPdf,
  vencimentoDoSantander,
  vencimentoNoNome,
} from '@/dominio/leituraFatura'
import type { Cartao } from './esquema'

const LIMITE_EM_BYTES = 5 * 1024 * 1024

export interface FaturaAberta {
  cartao: Cartao
  vencimento: string | null
  /** O ano de cada compra do Santander depende do vencimento. */
  ler: (vencimento: string) => FaturaLida
}

/** A mensagem já vem pronta para a tela. */
export class ErroDeArquivo extends Error {}
export class PedeSenha extends Error {}

export async function abrirFatura(arquivo: File, senha?: string): Promise<FaturaAberta> {
  if (arquivo.size > LIMITE_EM_BYTES) {
    throw new ErroDeArquivo('O arquivo passa de 5 MB. Confira se é mesmo a fatura.')
  }
  const bytes = new Uint8Array(await arquivo.arrayBuffer())
  const comeco = new TextDecoder('latin1').decode(bytes.subarray(0, 1024))
  if (comeco.includes('%PDF-')) return abrirPdf(bytes, senha)

  const fatura = lerCsvDoC6(decodificar(bytes))
  if (!fatura) {
    throw new ErroDeArquivo(
      'Não reconheci este arquivo. Do C6, baixe a fatura em CSV; do Santander, em PDF.',
    )
  }
  return { cartao: 'c6', vencimento: vencimentoNoNome(arquivo.name), ler: () => fatura }
}

function decodificar(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

async function abrirPdf(bytes: Uint8Array, senha: string | undefined): Promise<FaturaAberta> {
  const texto = await textoDoPdf(bytes, senha)
  if (texto.inteiras.length === 0) {
    throw new ErroDeArquivo(
      'Este PDF é só imagem, e não dá para ler o texto dele. Lance as compras à mão.',
    )
  }
  if (!ehDoSantander(texto)) {
    throw new ErroDeArquivo(
      'Só leio PDF do Santander. Se a fatura é do C6, baixe em CSV pelo aplicativo.',
    )
  }
  return {
    cartao: 'santander',
    vencimento: vencimentoDoSantander(texto),
    ler: (vencimento) => lerSantander(texto, vencimento),
  }
}

interface Pedaco {
  texto: string
  x: number
  fim: number
  y: number
}

async function textoDoPdf(bytes: Uint8Array, senha: string | undefined): Promise<TextoDoPdf> {
  // O leitor é grande: só é baixado por quem abre um PDF. A versão legacy atende celular antigo.
  const [pdfjs, { default: worker }] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker
  const tarefa = pdfjs.getDocument(
    senha === undefined ? { data: bytes } : { data: bytes, password: senha },
  )
  try {
    const pdf = await tarefa.promise
    const texto: TextoDoPdf = { linhas: [], inteiras: [] }
    for (let numero = 1; numero <= pdf.numPages; numero++) {
      const pagina = await pdf.getPage(numero)
      const meio = pagina.getViewport({ scale: 1 }).width / 2
      const { items } = await pagina.getTextContent()
      const pedacos = items.flatMap((item): Pedaco[] => {
        if (!('str' in item) || item.str.trim() === '') return []
        const x = Number(item.transform[4])
        return [{ texto: item.str, x, fim: x + item.width, y: Number(item.transform[5]) }]
      })
      // As compras vêm em duas colunas independentes; o resumo atravessa a página.
      texto.linhas.push(
        ...montarLinhas(pedacos.filter((p) => p.x < meio)),
        ...montarLinhas(pedacos.filter((p) => p.x >= meio)),
      )
      texto.inteiras.push(...montarLinhas(pedacos))
    }
    return texto
  } catch (erro) {
    if (erro instanceof Error && erro.name === 'PasswordException') throw new PedeSenha()
    throw new ErroDeArquivo(
      'Não consegui abrir este PDF. Baixe a fatura de novo e tente outra vez.',
    )
  } finally {
    await tarefa.destroy()
  }
}

const MESMA_LINHA = 3

function montarLinhas(pedacos: Pedaco[]): string[] {
  const linhas: Pedaco[][] = []
  for (const pedaco of [...pedacos].sort((a, b) => b.y - a.y)) {
    const atual = linhas.at(-1)
    if (atual?.[0] && atual[0].y - pedaco.y <= MESMA_LINHA) atual.push(pedaco)
    else linhas.push([pedaco])
  }
  return linhas.map((linha) => {
    linha.sort((a, b) => a.x - b.x)
    return linha.reduce((texto, pedaco, i) => {
      const anterior = linha[i - 1]
      const colado = anterior !== undefined && pedaco.x - anterior.fim < 1
      return `${texto}${i === 0 || colado ? '' : ' '}${pedaco.texto}`
    }, '')
  })
}

/** Id igual para a mesma compra: abrir o arquivo de novo não cria nada repetido. */
export async function idsDosItens(itens: readonly ItemLido[]): Promise<string[]> {
  return Promise.all(
    chavesDosItens(itens).map(async (chave) => {
      const resumo = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(chave))
      const hex = Array.from(new Uint8Array(resumo), (b) => b.toString(16).padStart(2, '0'))
      return `imp_${hex.join('')}`
    }),
  )
}
