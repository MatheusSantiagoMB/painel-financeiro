// Lê a fatura do cartão a partir do texto do arquivo. Funções puras: quem abre o arquivo é
// src/funcionalidades/casa/arquivo.ts. Formatos descritos em docs/dominio.md, seção "Casa".
import { dataValida, somarMeses } from './datas'
import { LIMITE_CENTAVOS } from './dinheiro'
import { semAcento } from './texto'

export interface ItemLido {
  data: string
  descricao: string
  /** Compra positiva; estorno ou crédito negativo. */
  valorCentavos: number
  parcelaNumero: number | null
  parcelaTotal: number | null
  finalCartao: string | null
}

export interface FaturaLida {
  itens: ItemLido[]
  /** Pagamentos da fatura anterior: não são compra. */
  pagamentos: { descricao: string; valorCentavos: number }[]
  /** Linhas que parecem lançamento, mas não foram entendidas. A pessoa confere uma a uma. */
  naoLidas: string[]
  totalCentavos: number | null
}

/** Aceita "155.71", "155,71", "1.234,56" e "-45,00". Devolve null no que for ambíguo. */
export function lerValorDoArquivo(texto: string): number | null {
  const limpo = texto.replace(/R\$|\s/g, '')
  const partes =
    /^(-?)(\d+)(?:[.,](\d{1,2}))?$/.exec(limpo) ??
    /^(-?)(\d{1,3}(?:\.\d{3})+),(\d{1,2})$/.exec(limpo)
  if (!partes) return null
  const reais = (partes[2] ?? '').replaceAll('.', '')
  const total = Number(reais + (partes[3] ?? '').padEnd(2, '0'))
  if (total > LIMITE_CENTAVOS) return null
  return partes[1] && total !== 0 ? -total : total
}

export const limparDescricao = (texto: string) => texto.replace(/\s+/g, ' ').trim().slice(0, 140)

const ehPagamento = (descricao: string) =>
  /^(inclusao de pagamento|pagamento (de|da) fatura|pag fatura|pagamento efetuado|pagamento recebido)/.test(
    semAcento(descricao),
  )

export function lerParcela(numero: string | undefined, total: string | undefined) {
  const n = Number(numero)
  const t = Number(total)
  const valida = n >= 1 && t >= 2 && t <= 99 && n <= t
  return { parcelaNumero: valida ? n : null, parcelaTotal: valida ? t : null }
}

export function separarColunas(linha: string, separador = ';'): string[] {
  const colunas: string[] = []
  let atual = ''
  let entreAspas = false
  for (const letra of linha) {
    if (letra === '"') entreAspas = !entreAspas
    else if (letra === separador && !entreAspas) {
      colunas.push(atual)
      atual = ''
    } else atual += letra
  }
  return [...colunas, atual].map((c) => c.trim())
}

function lerDataBrasileira(texto: string): string | null {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto)
  const data = partes ? `${partes[3]}-${partes[2]}-${partes[1]}` : ''
  return dataValida(data) ? data : null
}

/** Fatura do C6 em CSV. Devolve null se o arquivo não tiver as colunas esperadas. */
export function lerCsvDoC6(texto: string): FaturaLida | null {
  const [cabecalho = '', ...linhas] = texto.split(/\r?\n/).filter((l) => l.trim() !== '')
  const nomes = separarColunas(cabecalho).map(semAcento)
  const posicao = {
    data: nomes.indexOf('data de compra'),
    final: nomes.indexOf('final do cartao'),
    descricao: nomes.indexOf('descricao'),
    parcela: nomes.indexOf('parcela'),
    valor: nomes.indexOf('valor (em r$)'),
  }
  if (posicao.data < 0 || posicao.descricao < 0 || posicao.valor < 0) return null

  const fatura: FaturaLida = { itens: [], pagamentos: [], naoLidas: [], totalCentavos: null }
  for (const linha of linhas) {
    const colunas = separarColunas(linha)
    const data = lerDataBrasileira(colunas[posicao.data] ?? '')
    const descricao = limparDescricao(colunas[posicao.descricao] ?? '')
    const valorCentavos = lerValorDoArquivo(colunas[posicao.valor] ?? '')
    if (!data || !descricao || valorCentavos === null) {
      fatura.naoLidas.push(linha)
    } else if (ehPagamento(descricao)) {
      fatura.pagamentos.push({ descricao, valorCentavos })
    } else if (valorCentavos !== 0) {
      const parcela = /^(\d{1,2})\s*\/\s*(\d{1,2})$/.exec(colunas[posicao.parcela] ?? '')
      const final = colunas[posicao.final] ?? ''
      fatura.itens.push({
        data,
        descricao,
        valorCentavos,
        ...lerParcela(parcela?.[1], parcela?.[2]),
        finalCartao: /^\d{4}$/.test(final) ? final : null,
      })
    }
  }
  return fatura
}

/** "Fatura_2026-12-10.csv" traz o vencimento no nome. */
export function vencimentoNoNome(nomeDoArquivo: string): string | null {
  const data = /(\d{4}-\d{2}-\d{2})/.exec(nomeDoArquivo)?.[1] ?? ''
  return dataValida(data) ? data : null
}

const VALOR = String.raw`-?\s?\d{1,3}(?:\.\d{3})*,\d{2}`
const TOTAL_E_VENCIMENTO = new RegExp(String.raw`R\$\s*(${VALOR})\s+(\d{2}/\d{2}/\d{4})`)

/** O PDF do Santander, já em texto. `linhas` vêm coluna por coluna; `inteiras`, de ponta a ponta. */
export interface TextoDoPdf {
  linhas: string[]
  inteiras: string[]
}

export const ehDoSantander = ({ inteiras }: TextoDoPdf) =>
  /santander|detalhamento da fatura/i.test(inteiras.join('\n'))

export function vencimentoDoSantander({ inteiras }: TextoDoPdf): string | null {
  const texto = inteiras.join('\n')
  const achada =
    TOTAL_E_VENCIMENTO.exec(texto)?.[2] ??
    /vencimento[\s\S]{0,80}?(\d{2}\/\d{2}\/\d{4})/i.exec(texto)?.[1]
  return lerDataBrasileira(achada ?? '')
}

// [ícone] DD/MM DESCRIÇÃO [parcela NN/NN] VALOR [valor em dólar]
const LINHA_DO_SANTANDER = new RegExp(
  String.raw`^(?:\S{1,2}\s+)?(\d{2})/(\d{2})\s+(.+?)(?:\s+(\d{2})/(\d{2}))?\s+(${VALOR})(?:\s+${VALOR})?$`,
)
const COMECA_COM_DATA = /^(?:\S{1,2}\s+)?\d{2}\/\d{2}\s+\S/
// Cobranças do banco que podem vir sem data. O resumo repete esses nomes, então só avisa.
const COBRANCA_SEM_DATA = new RegExp(
  String.raw`^(?:anuidade|juros|multa|encargos|tarifa|seguro|mora)\b.*?(${VALOR})$`,
  'i',
)
const IOF_SEM_DATA = new RegExp(String.raw`^(IOF [^\d]+?)\s+(${VALOR})(?:\s+${VALOR})?$`, 'i')
const CARTAO = /[X*]{4}\s+(\d{4})\b/i

/**
 * Fatura do Santander. A linha só tem dia e mês: o ano é o mais recente que não passa do
 * vencimento, descontados os meses das parcelas já pagas.
 */
export function lerSantander(texto: TextoDoPdf, vencimento: string): FaturaLida {
  const inteiro = texto.inteiras.join('\n')
  const saldo =
    new RegExp(String.raw`saldo desta fatura\s*(?:R\$)?\s*(${VALOR})`, 'i').exec(inteiro)?.[1] ??
    TOTAL_E_VENCIMENTO.exec(inteiro)?.[1]
  const fatura: FaturaLida = {
    itens: [],
    pagamentos: [],
    naoLidas: [],
    totalCentavos: saldo ? lerValorDoArquivo(saldo) : null,
  }
  let finalCartao: string | null = null
  let ultimaData = vencimento

  const inicio = texto.linhas.findIndex((l) => /detalhamento da fatura/i.test(l))
  for (const bruta of texto.linhas.slice(Math.max(inicio, 0))) {
    const linha = bruta.replace(/\s+/g, ' ').trim()
    const iof = IOF_SEM_DATA.exec(linha)
    if (iof) {
      const valorCentavos = lerValorDoArquivo(iof[2] ?? '')
      if (valorCentavos) {
        fatura.itens.push({
          data: ultimaData,
          descricao: limparDescricao(iof[1] ?? ''),
          valorCentavos,
          parcelaNumero: null,
          parcelaTotal: null,
          finalCartao,
        })
      }
      continue
    }
    const partes = LINHA_DO_SANTANDER.exec(linha)
    if (!partes) {
      finalCartao = CARTAO.exec(linha)?.[1] ?? finalCartao
      const cobranca = lerValorDoArquivo(COBRANCA_SEM_DATA.exec(linha)?.[1] ?? '')
      if (COMECA_COM_DATA.test(linha) || cobranca) fatura.naoLidas.push(linha)
      continue
    }
    const [, dia = '', mes = '', nome = '', numero, total, valor = ''] = partes
    const descricao = limparDescricao(nome)
    const valorCentavos = lerValorDoArquivo(valor)
    const parcela = lerParcela(numero, total)
    const data = completarAno(dia, mes, vencimento, (parcela.parcelaNumero ?? 1) - 1)
    if (!data || valorCentavos === null) {
      fatura.naoLidas.push(linha)
    } else if (ehPagamento(descricao)) {
      fatura.pagamentos.push({ descricao, valorCentavos })
    } else if (valorCentavos !== 0) {
      fatura.itens.push({ data, descricao, valorCentavos, ...parcela, finalCartao })
      ultimaData = data
    }
  }
  return fatura
}

function completarAno(dia: string, mes: string, vencimento: string, mesesAntes: number) {
  const limite = somarMeses(vencimento, -mesesAntes)
  const ano = Number(limite.slice(0, 4))
  // Quatro anos bastam para achar um 29 de fevereiro.
  for (const candidato of [ano, ano - 1, ano - 2, ano - 3, ano - 4]) {
    const data = `${candidato}-${mes}-${dia}`
    if (dataValida(data) && data <= limite) return data
  }
  return null
}

/** Texto que identifica cada item. Linhas iguais no mesmo arquivo ganham um número de ordem. */
export function chavesDosItens(itens: readonly ItemLido[]): string[] {
  const vistas = new Map<string, number>()
  return itens.map((i) => {
    const chave = [
      i.data,
      i.descricao,
      i.valorCentavos,
      i.parcelaNumero ?? '',
      i.parcelaTotal ?? '',
      i.finalCartao ?? '',
    ].join('|')
    const vez = (vistas.get(chave) ?? 0) + 1
    vistas.set(chave, vez)
    return `${chave}|${vez}`
  })
}
