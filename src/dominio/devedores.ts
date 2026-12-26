// Regras de docs/dominio.md, seção "A receber".
import { type DiasDoCartao, faturaDaCompra, fechamentoDaFatura } from './cartao'
import { mesDaData, somarMesesAoMes } from './datas'
import { somarCentavos } from './dinheiro'
import { mesesEntre } from './plano'

export interface DividaBasica {
  /** O valor de cada parcela, e não o total da compra. */
  valorCentavos: number
  /** O mês da fatura em que vem a primeira parcela anotada. */
  primeiroMes: string
  /** Quantas parcelas foram anotadas, a partir da primeira. */
  vezes: number
  /** Na compra que já estava no meio: o número da primeira anotada e em quantas vezes ela foi. */
  parcelaNumero?: number | null
  parcelaTotal?: number | null
}

export interface MesDevido {
  mes: string
  totalCentavos: number
  /** O que ainda não foi pago desse mês. */
  faltaCentavos: number
}

export const ultimoMes = (divida: DividaBasica) =>
  somarMesesAoMes(divida.primeiroMes, divida.vezes - 1)

/** "5 de 12", como na fatura do banco. Nulo na compra de uma vez só. Fora do prazo, vale a ponta. */
export function parcelaNoMes(divida: DividaBasica, mes: string) {
  const total = divida.parcelaTotal ?? divida.vezes
  if (total === 1) return null
  const passaram = Math.min(Math.max(0, mesesEntre(divida.primeiroMes, mes)), divida.vezes - 1)
  return { numero: (divida.parcelaNumero ?? 1) + passaram, total }
}

/**
 * Quantas parcelas anotar ao salvar a compra que começa nesta parcela. As do fim que estão em outra
 * anotação, como as que diferem em um centavo, continuam lá.
 */
export function parcelasAnotadas(numero: number, total: number, antes?: DividaBasica): number {
  const ultima = antes && (antes.parcelaNumero ?? 1) + antes.vezes - 1
  const emOutra = antes && ultima ? (antes.parcelaTotal ?? antes.vezes) - ultima : 0
  return Math.max(1, total - numero + 1 - emOutra)
}

/** Mês a mês, do mais antigo ao mais novo. O que foi recebido quita primeiro o mais antigo. */
export function mesesDevidos(
  dividas: readonly DividaBasica[],
  recebidos: readonly { valorCentavos: number }[],
): MesDevido[] {
  const totais = new Map<string, number>()
  for (const divida of dividas) {
    for (let i = 0; i < divida.vezes; i++) {
      const mes = somarMesesAoMes(divida.primeiroMes, i)
      totais.set(mes, (totais.get(mes) ?? 0) + divida.valorCentavos)
    }
  }
  let sobra = somarCentavos(recebidos.map((r) => r.valorCentavos))
  return [...totais]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([mes, totalCentavos]) => {
      const pago = Math.min(sobra, totalCentavos)
      sobra -= pago
      return { mes, totalCentavos, faltaCentavos: totalCentavos - pago }
    })
}

export interface ResumoDoDevedor {
  /** O mês mais antigo com algo a pagar. Nulo quando está tudo pago. */
  proximo: MesDevido | null
  atrasadoCentavos: number
  /** Tudo que falta, somando as parcelas futuras. */
  totalCentavos: number
  /** Recebido além de tudo que foi anotado. */
  adiantadoCentavos: number
  /** Os meses que ainda têm algo a pagar. */
  meses: MesDevido[]
}

export function resumoDoDevedor(
  dividas: readonly DividaBasica[],
  recebidos: readonly { valorCentavos: number }[],
  mesAtual: string,
): ResumoDoDevedor {
  const todos = mesesDevidos(dividas, recebidos)
  const meses = todos.filter((m) => m.faltaCentavos > 0)
  const recebido = somarCentavos(recebidos.map((r) => r.valorCentavos))
  const devido = somarCentavos(todos.map((m) => m.totalCentavos))
  return {
    proximo: meses[0] ?? null,
    atrasadoCentavos: somarCentavos(
      meses.filter((m) => m.mes < mesAtual).map((m) => m.faltaCentavos),
    ),
    totalCentavos: somarCentavos(meses.map((m) => m.faltaCentavos)),
    adiantadoCentavos: Math.max(0, recebido - devido),
    meses,
  }
}

/** Quanto das compras de outra pessoa vem na fatura desse mês. */
export const parcelasNoMes = (dividas: readonly DividaBasica[], mes: string) =>
  somarCentavos(
    dividas.filter((d) => d.primeiroMes <= mes && mes <= ultimoMes(d)).map((d) => d.valorCentavos),
  )

/** O que falta receber até um mês, com os atrasados e sem as parcelas que ainda vêm depois. */
export const faltaAteOMes = (
  dividas: readonly DividaBasica[],
  recebidos: readonly { valorCentavos: number }[],
  mes: string,
) =>
  somarCentavos(
    mesesDevidos(dividas, recebidos)
      .filter((m) => m.mes <= mes)
      .map((m) => m.faltaCentavos),
  )

/** O que é meu e o que é de cada pessoa em uma fatura. A soma é o valor que o banco cobra. */
export function separarFatura<T extends DividaBasica & { contaId: string | null }>(
  minhasCentavos: number,
  pessoas: readonly { id: string; nome: string; dividas: readonly T[] }[],
  contaId: string,
  mes: string,
) {
  const deOutros = pessoas
    .map(({ id, nome, dividas }) => {
      const compras = dividas.filter(
        (d) => d.contaId === contaId && d.primeiroMes <= mes && mes <= ultimoMes(d),
      )
      return { id, nome, compras, centavos: parcelasNoMes(compras, mes) }
    })
    .filter((p) => p.centavos > 0)
  return {
    minhasCentavos,
    deOutros,
    totalCentavos: minhasCentavos + somarCentavos(deOutros.map((p) => p.centavos)),
  }
}

export interface CompraNaFatura {
  id: string
  descricao: string
  valorCentavos: number
  faturaMes: string | null
  parcelaNumero: number | null
  parcelaTotal: number | null
}

/**
 * Uma compra que era minha e é de outra pessoa. As parcelas de valor igual e seguidas viram uma
 * anotação só; o centavo a mais da primeira fica em outra. O id começa com o da compra, para o
 * arquivo do banco reconhecer que ela já entrou.
 */
export function comoDividas(compras: readonly CompraNaFatura[], contaId: string) {
  const dividas: {
    id: string
    campos: Required<DividaBasica> & { contaId: string; descricao: string }
  }[] = []
  const ordenadas = [...compras].sort((a, b) =>
    (a.faturaMes ?? '').localeCompare(b.faturaMes ?? ''),
  )
  for (const compra of ordenadas) {
    const { id, descricao, valorCentavos, faturaMes, parcelaNumero, parcelaTotal } = compra
    if (!faturaMes || valorCentavos >= 0) {
      throw new RangeError('Só um gasto que está em uma fatura pode ser de outra pessoa')
    }
    const anterior = dividas.at(-1)?.campos
    if (
      anterior &&
      anterior.valorCentavos === -valorCentavos &&
      anterior.descricao === descricao &&
      somarMesesAoMes(ultimoMes(anterior), 1) === faturaMes
    ) {
      anterior.vezes++
      continue
    }
    dividas.push({
      id: `${id}_outra`,
      campos: {
        contaId,
        descricao,
        valorCentavos: -valorCentavos,
        primeiroMes: faturaMes,
        vezes: 1,
        parcelaNumero,
        parcelaTotal,
      },
    })
  }
  return dividas
}

/** O caminho de volta: a compra era minha. Sem a data certa, vale o primeiro dia da fatura. */
export function comoLancamentos(
  divida: DividaBasica & { id: string; descricao: string },
  destino: { contaId: string; categoriaId: string; cartao: DiasDoCartao; hoje: string },
) {
  const { id, descricao, valorCentavos, primeiroMes, vezes } = divida
  const { contaId, categoriaId, cartao, hoje } = destino
  const total = divida.parcelaTotal ?? vezes
  return Array.from({ length: vezes }, (_, i) => {
    const faturaMes = somarMesesAoMes(primeiroMes, i)
    const data =
      faturaDaCompra(hoje, cartao) === faturaMes
        ? hoje
        : fechamentoDaFatura(somarMesesAoMes(faturaMes, -1), cartao)
    return {
      id: `${id}_${faturaMes}`,
      campos: {
        tipo: 'saida' as const,
        valorCentavos: -valorCentavos,
        data,
        mes: mesDaData(data),
        descricao,
        contaId,
        categoriaId,
        transferenciaId: null,
        ocultoNasAnalises: false,
        faturaMes,
        parcelamentoId: total > 1 ? id : null,
        parcelaNumero: total > 1 ? (divida.parcelaNumero ?? 1) + i : null,
        parcelaTotal: total > 1 ? total : null,
      },
    }
  })
}
