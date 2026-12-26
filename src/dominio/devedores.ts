// Regras de docs/dominio.md, seção "Te deve".
import { somarMesesAoMes } from './datas'
import { somarCentavos } from './dinheiro'

export interface DividaBasica {
  /** O valor de cada parcela, e não o total da compra. */
  valorCentavos: number
  /** O mês da fatura em que vem a primeira parcela anotada. */
  primeiroMes: string
  vezes: number
}

export interface MesDevido {
  mes: string
  totalCentavos: number
  /** O que ainda não foi pago desse mês. */
  faltaCentavos: number
}

export const ultimoMes = (divida: DividaBasica) =>
  somarMesesAoMes(divida.primeiroMes, divida.vezes - 1)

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
