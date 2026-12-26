// Regras de docs/dominio.md, seção "Importação". Funções puras: o arquivo já vem em texto.
import { LIMITE_DE_PARCELAS } from './cartao'
import { dataValida, mesDaData, somarDias, somarMeses, somarMesesAoMes } from './datas'
import { type DividaBasica, ultimoMes } from './devedores'
import { CAMPOS_DE_OUTRAS_FASES, type CategoriaBasica } from './lancamentos'
import { lerParcela, lerValorDoArquivo, limparDescricao, separarColunas } from './leituraFatura'
import { semAcento } from './texto'

export interface LinhaLida {
  data: string
  descricao: string
  /** Com o sinal do app: gasto negativo, entrada positiva. */
  valorCentavos: number
  parcelaNumero: number | null
  parcelaTotal: number | null
  /** O identificador que o banco dá em OFX. */
  fitid: string | null
}

export interface ArquivoLido {
  linhas: LinhaLida[]
  /** Pagamentos da fatura, que não são compra. */
  pagamentos: number
  naoLidas: string[]
}

/** Fatura do Nubank em CSV: date,title,amount. Compra vem positiva. Nulo se não for esse formato. */
export function lerCsvDoNubank(texto: string): ArquivoLido | null {
  const [cabecalho = '', ...linhas] = texto.split(/\r?\n/).filter((l) => l.trim() !== '')
  const nomes = separarColunas(cabecalho.replace(/^\uFEFF/, ''), ',').map(semAcento)
  const [data, titulo, valor] = ['date', 'title', 'amount'].map((n) => nomes.indexOf(n))
  if (data === undefined || titulo === undefined || valor === undefined) return null
  if (data < 0 || titulo < 0 || valor < 0) return null

  const lido: ArquivoLido = { linhas: [], pagamentos: 0, naoLidas: [] }
  for (const linha of linhas) {
    const colunas = separarColunas(linha, ',')
    const dia = colunas[data] ?? ''
    const bruta = limparDescricao(colunas[titulo] ?? '')
    const centavos = lerValorDoArquivo(colunas[valor] ?? '')
    if (!dataValida(dia) || !bruta || centavos === null) {
      lido.naoLidas.push(linha)
      continue
    }
    if (/^pagamento (recebido|efetuado)/.test(semAcento(bruta))) {
      lido.pagamentos++
      continue
    }
    if (centavos === 0) continue
    const partes = /^(.*?)\s*-\s*parcela (\d{1,2})\/(\d{1,2})$/i.exec(bruta)
    const parcela = lerParcela(partes?.[2], partes?.[3])
    const cabe = (parcela.parcelaTotal ?? 0) <= LIMITE_DE_PARCELAS
    lido.linhas.push({
      data: dia,
      descricao: partes?.[1] || bruta,
      valorCentavos: 0 - centavos,
      parcelaNumero: cabe ? parcela.parcelaNumero : null,
      parcelaTotal: cabe ? parcela.parcelaTotal : null,
      fitid: null,
    })
  }
  return lido
}

/** Extrato em OFX, com ou sem as etiquetas fechadas. Nulo se não for OFX. */
export function lerOfx(texto: string): ArquivoLido | null {
  if (!/<OFX>/i.test(texto)) return null
  const lido: ArquivoLido = { linhas: [], pagamentos: 0, naoLidas: [] }
  for (const bloco of texto.split(/<STMTTRN>/i).slice(1)) {
    const conteudo = bloco.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0] ?? ''
    const campo = (nome: string) =>
      new RegExp(`<${nome}>([^<\\r\\n]*)`, 'i')
        .exec(conteudo)?.[1]
        ?.replace(/&amp;/g, '&')
        .trim() ?? ''
    const data = campo('DTPOSTED').replace(/^(\d{4})(\d{2})(\d{2}).*$/, '$1-$2-$3')
    const valorCentavos = lerValorDoArquivo(campo('TRNAMT').replace(/^\+/, ''))
    if (!dataValida(data) || valorCentavos === null) {
      lido.naoLidas.push(limparDescricao(conteudo.replace(/<[^>]*>/g, ' ')))
    } else if (valorCentavos !== 0) {
      lido.linhas.push({
        data,
        descricao: limparDescricao(campo('MEMO') || campo('NAME')) || 'Sem descrição',
        valorCentavos,
        parcelaNumero: null,
        parcelaTotal: null,
        fitid: campo('FITID') || null,
      })
    }
  }
  return lido
}

/** No extrato do cartão, o dinheiro que entrou para pagar a fatura. Não é estorno nem renda. */
export const ehPagamentoDaFatura = ({ descricao, valorCentavos }: LinhaLida) =>
  valorCentavos > 0 && /^(pagamento|pagto|pgto)\b/.test(semAcento(descricao))

/** O mês da fatura em que caiu a primeira parcela de uma linha. */
const primeiraFatura = (linha: LinhaLida, faturaMes: string) =>
  somarMesesAoMes(faturaMes, 1 - (linha.parcelaNumero ?? 1))

/**
 * O texto que identifica cada linha. A parcela usa a compra inteira, sem o valor nem a data: a
 * 2/10 da fatura que vem tem a mesma chave da 1/10 desta, e não cria a compra outra vez.
 */
export function chavesDasLinhas(
  linhas: readonly LinhaLida[],
  contaId: string,
  faturaMes: string | null,
): string[] {
  const base = linhas.map((l) => {
    if (l.fitid) return [contaId, 'fitid', l.fitid].join('|')
    if (l.parcelaTotal && faturaMes) {
      const inicio = primeiraFatura(l, faturaMes)
      return [contaId, 'parcela', semAcento(l.descricao), l.parcelaTotal, inicio].join('|')
    }
    return [contaId, l.data, l.descricao, l.valorCentavos].join('|')
  })
  // Linhas iguais ganham um número de ordem. Pelo valor, para não depender da ordem do arquivo.
  const ordem = linhas
    .map((l, i) => ({ i, valor: l.valorCentavos }))
    .sort((a, b) => a.valor - b.valor || a.i - b.i)
  const vistas = new Map<string, number>()
  const chaves = [...base]
  for (const { i } of ordem) {
    const chave = base[i] ?? ''
    const vez = (vistas.get(chave) ?? 0) + 1
    vistas.set(chave, vez)
    chaves[i] = `${chave}|${vez}`
  }
  return chaves
}

/** De quem é a compra: minha, de quem usa o cartão, ou dos dois em partes iguais. */
export type DeQuem = 'minha' | 'metade' | 'outra'

export type Destino =
  | { tipo: 'categoria'; categoriaId: string }
  /** O valor é só a parte do dono, quando a fatura paga é dividida. */
  | { tipo: 'transferencia'; contaId: string; faturaMes: string | null; valorCentavos: number }
  /** Quem usa o cartão pagou o que devia. */
  | { tipo: 'recebimento'; devedorId: string }

export interface LinhaEscolhida {
  id: string
  linha: LinhaLida
  destino: Destino
  deQuem: DeQuem
  devedorId: string | null
  /** A fatura em que começa o que já está anotado desta compra, se for depois desta. */
  anotadaDesde?: string | null
}

export interface DocumentoNovo {
  colecao: 'lancamentos' | 'dividas' | 'recebimentos'
  id: string
  campos: Record<string, unknown>
}

/** Os documentos de uma linha. Na fatura, a parcela traz junto as que ainda vão vir. */
export function montarImportacao(
  { id, linha, destino, deQuem, devedorId, anotadaDesde = null }: LinhaEscolhida,
  contaId: string,
  faturaMes: string | null,
): DocumentoNovo[] {
  const { data, descricao, valorCentavos } = linha
  const comuns = {
    ...CAMPOS_DE_OUTRAS_FASES,
    descricao,
    origem: 'importacao',
    ocultoNasAnalises: false,
  }
  if (destino.tipo === 'recebimento') {
    const campos = { devedorId: destino.devedorId, valorCentavos, data }
    return [{ colecao: 'recebimentos', id, campos }]
  }
  if (destino.tipo === 'transferencia') {
    if (destino.valorCentavos === 0) return []
    const ponta = {
      ...comuns,
      tipo: 'transferencia',
      data,
      mes: mesDaData(data),
      categoriaId: null,
      transferenciaId: id,
    }
    const daqui = { contaId, valorCentavos: destino.valorCentavos, faturaMes }
    const deLa = {
      contaId: destino.contaId,
      valorCentavos: 0 - destino.valorCentavos,
      faturaMes: destino.faturaMes,
    }
    // Os mesmos ids de montarLancamentos(), para a edição achar as duas pontas.
    return [daqui, deLa].map((lado) => ({
      colecao: 'lancamentos',
      id: `${id}_${lado.valorCentavos < 0 ? 'origem' : 'destino'}`,
      campos: { ...ponta, ...lado },
    }))
  }

  const numero = linha.parcelaNumero ?? 1
  const total = linha.parcelaTotal ?? 1
  let faltam = faturaMes ? total - numero + 1 : 1
  // As parcelas que vieram de uma fatura mais nova já estão anotadas.
  while (faturaMes && anotadaDesde && faltam > 1) {
    if (somarMesesAoMes(faturaMes, faltam - 1) < anotadaDesde) break
    faltam--
  }
  const documentos: DocumentoNovo[] = []
  // Na metade, o centavo que sobra fica com o dono do cartão.
  const daOutra =
    deQuem === 'minha' || !devedorId || !faturaMes || valorCentavos >= 0
      ? 0
      : deQuem === 'outra'
        ? valorCentavos
        : Math.trunc(valorCentavos / 2)
  if (daOutra !== 0) {
    documentos.push({
      colecao: 'dividas',
      id: anotadaDesde ? `${id}_${numero}` : id,
      campos: {
        devedorId,
        contaId,
        descricao,
        valorCentavos: -daOutra,
        primeiroMes: faturaMes,
        vezes: faltam,
        parcelaNumero: linha.parcelaNumero,
        parcelaTotal: linha.parcelaTotal,
      },
    })
  }
  const minha = valorCentavos - daOutra
  if (minha === 0) return documentos
  for (let i = 0; i < faltam; i++) {
    const quando = somarMeses(data, i)
    documentos.push({
      colecao: 'lancamentos',
      id: linha.parcelaTotal ? `${id}_${numero + i}` : id,
      campos: {
        ...comuns,
        tipo: minha < 0 ? 'saida' : 'entrada',
        valorCentavos: minha,
        data: quando,
        mes: mesDaData(quando),
        contaId,
        categoriaId: destino.categoriaId,
        transferenciaId: null,
        faturaMes: faturaMes && somarMesesAoMes(faturaMes, i),
        parcelamentoId: linha.parcelaTotal ? id : null,
        parcelaNumero: linha.parcelaTotal ? numero + i : null,
        parcelaTotal: linha.parcelaTotal,
      },
    })
  }
  return documentos
}

interface Conhecido {
  id: string
  data: string
  valorCentavos: number
  contaId: string
  origem: string
  tipo: string
  faturaMes?: string | null
}

export interface DividaConhecida extends DividaBasica {
  id: string
  /** Nulo na que foi anotada à mão. */
  contaId: string | null
}

const daMesmaCompra = (dividas: readonly DividaConhecida[], id: string) =>
  dividas.filter((d) => d.id === id || d.id.startsWith(`${id}_`))

/** Quando a fatura antiga chega depois da nova: a partir de que mês a compra já está anotada. */
export function anotadaDesde(
  id: string,
  dividas: readonly DividaConhecida[],
  faturaMes: string | null,
): string | null {
  const meses = daMesmaCompra(dividas, id).map((d) => d.primeiroMes)
  return meses.filter((mes) => faturaMes !== null && mes > faturaMes).sort()[0] ?? null
}

interface NoApp {
  lancamentos: readonly Conhecido[]
  dividas?: readonly DividaConhecida[]
  recebimentos?: readonly { id: string; data: string; valorCentavos: number }[]
}

/**
 * Diz se a linha já entrou por este arquivo ou parece um lançamento feito de outro jeito: mesmo
 * valor com até 3 dias de diferença, ou até 10 para um fixo, que o app lança no dia combinado. A
 * compra anotada à mão em A receber não tem data: vale o valor, inteiro ou metade, nesta fatura.
 */
export function situacaoDaLinha(
  { id, linha, parteCentavos }: Pick<LinhaEscolhida, 'id' | 'linha'> & { parteCentavos?: number },
  { lancamentos, dividas = [], recebimentos = [] }: NoApp,
  contaId: string,
  faturaMes: string | null,
): 'nova' | 'existe' | 'parecida' {
  const daLinha = linha.parcelaNumero ? `${id}_${linha.parcelaNumero}` : id
  const cobre = (d: DividaConhecida) =>
    !linha.parcelaNumero || !faturaMes || d.primeiroMes <= faturaMes
  if (daMesmaCompra(dividas, id).some(cobre)) return 'existe'
  const ids = [daLinha, `${id}_origem`, `${id}_destino`]
  if ([...lancamentos, ...recebimentos].some((l) => ids.includes(l.id))) return 'existe'
  // A compra que trocou de dono tem outro id, que começa igual, e continua na mesma fatura.
  const trocou = lancamentos.some((l) => l.id.startsWith(`${id}_`) && l.faturaMes === faturaMes)
  if (faturaMes && trocou) return 'existe'

  const perto = (data: string, dias: number) =>
    data <= somarDias(linha.data, dias) && linha.data <= somarDias(data, dias)
  const valor = Math.abs(linha.valorCentavos)
  const parecida =
    lancamentos.some((l) => {
      // Duas compras iguais no mesmo arquivo são duas compras. A transferência pode ter vindo do
      // extrato da outra conta.
      const doArquivo = l.origem === 'importacao' && l.contaId === contaId
      if (doArquivo && l.tipo !== 'transferencia') return false
      const mesmoValor = [linha.valorCentavos, parteCentavos].includes(l.valorCentavos)
      return mesmoValor && perto(l.data, l.origem === 'recorrencia' ? 10 : 3)
    }) ||
    recebimentos.some((r) => r.valorCentavos === linha.valorCentavos && perto(r.data, 3)) ||
    (faturaMes !== null &&
      linha.valorCentavos < 0 &&
      dividas.some(
        (d) =>
          d.contaId === null &&
          [valor, Math.trunc(valor / 2)].includes(d.valorCentavos) &&
          d.primeiroMes <= faturaMes &&
          faturaMes <= ultimoMes(d),
      ))
  return parecida ? 'parecida' : 'nova'
}

const LOJAS: [RegExp, string][] = [
  [
    /ifood|^ifd|burg|pizz|restaur|lanch|padar|panific|acai|cafe|bar\b|choperia|cervej/,
    'comer-fora',
  ],
  [/uber|99app|^99|estacion|posto|shell|ipiranga|combust|metro|onibus/, 'transporte'],
  [/mercado(?!\s*livre|livre)|supermerc|atacad|hortifruti|frutas|carrefour/, 'mercado'],
  [/cinema|cinemark|netflix|spotify|steam|sympla|ingresso|playstation|xbox/, 'lazer'],
  [/drogar|farmac|droga|raia|clinica|dentist|hospital|wellhub|gympass/, 'saude'],
  [/amazon|mercadolivre|mercado livre|shopee|magalu|centauro|decathlon|adidas|renner/, 'compras'],
]

/**
 * De quem foi a última compra na mesma loja. Só olha as faturas recentes, em que a parte do dono
 * também foi lida: sem ela, uma compra dividida pareceria toda da outra pessoa.
 */
export function sugerirDeQuem(
  linha: LinhaLida,
  historico: readonly { descricao: string; valorCentavos: number }[],
  dividas: readonly (DividaConhecida & { descricao: string; devedorId: string })[],
  faturaMes: string | null,
): { deQuem: DeQuem; devedorId: string | null } {
  const nome = semAcento(linha.descricao)
  const divida = dividas.find(
    (d) =>
      semAcento(d.descricao) === nome &&
      faturaMes !== null &&
      d.primeiroMes >= somarMesesAoMes(faturaMes, -1),
  )
  if (!divida || linha.valorCentavos > 0) return { deQuem: 'minha', devedorId: null }
  const minhas = historico.filter((l) => semAcento(l.descricao) === nome)
  if (minhas.length === 0) return { deQuem: 'outra', devedorId: divida.devedorId }
  const dividida = minhas.some((l) => Math.abs(-l.valorCentavos - divida.valorCentavos) <= 1)
  return dividida
    ? { deQuem: 'metade', devedorId: divida.devedorId }
    : { deQuem: 'minha', devedorId: null }
}

/** A categoria da última vez que a loja apareceu ou, sem isso, um palpite pelo nome. */
export function sugerirCategoria(
  linha: LinhaLida,
  historico: readonly { descricao: string; categoriaId: string | null }[],
  categorias: readonly CategoriaBasica[],
): string {
  // O estorno devolve à categoria da loja.
  const nome = semAcento(linha.descricao).replace(/^estorno (de |- )?/, '')
  const tipo = linha.valorCentavos < 0 ? 'saida' : 'entrada'
  const serve = (id: string | null | undefined) =>
    categorias.some((c) => c.id === id && (c.tipo === tipo || tipo === 'entrada'))
  const antes = historico.find((l) => semAcento(l.descricao) === nome && serve(l.categoriaId))
  if (antes?.categoriaId) return antes.categoriaId
  const palpite = LOJAS.find(([padrao]) => padrao.test(nome))?.[1]
  return palpite && serve(palpite) ? palpite : ''
}
