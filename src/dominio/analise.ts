// Regras de docs/dominio.md, seções "Gráficos" e "Patrimônio".
import { dataNoMes } from './datas'
import { somarCentavos } from './dinheiro'
import { type CategoriaBasica, calcularTotais, type LancamentoBasico } from './lancamentos'

export interface GastoDaCategoria {
  /** Nulo reúne o que não tem categoria conhecida. */
  categoriaId: string | null
  gastoCentavos: number
  /** O mesmo trecho do mês anterior. */
  antesCentavos: number
  /** Inteiro de 0 a 100, em relação à maior categoria. */
  tamanho: number
}

function porCategoria(
  lancamentos: readonly LancamentoBasico[],
  categorias: readonly CategoriaBasica[],
): Map<string | null, number> {
  const conhecidas = new Set(categorias.map((c) => c.id))
  const grupos = new Map<string | null, LancamentoBasico[]>()
  for (const l of lancamentos) {
    const id = l.categoriaId !== null && conhecidas.has(l.categoriaId) ? l.categoriaId : null
    grupos.set(id, [...(grupos.get(id) ?? []), l])
  }
  return new Map(
    [...grupos].map(([id, lista]) => [id, calcularTotais(lista, categorias).gastosCentavos]),
  )
}

/** Da que mais gastou à que menos gastou. Categoria sem gasto nos dois meses não aparece. */
export function gastosPorCategoria(
  atuais: readonly LancamentoBasico[],
  anteriores: readonly LancamentoBasico[],
  categorias: readonly CategoriaBasica[],
): GastoDaCategoria[] {
  const agora = porCategoria(atuais, categorias)
  const antes = porCategoria(anteriores, categorias)
  const maior = Math.max(1, ...agora.values())
  return [...new Set([...agora.keys(), ...antes.keys()])]
    .map((categoriaId) => {
      const gastoCentavos = agora.get(categoriaId) ?? 0
      return {
        categoriaId,
        gastoCentavos,
        antesCentavos: antes.get(categoriaId) ?? 0,
        tamanho: Math.max(0, Math.round((gastoCentavos * 100) / maior)),
      }
    })
    .filter((g) => g.gastoCentavos !== 0 || g.antesCentavos !== 0)
    .sort((a, b) => b.gastoCentavos - a.gastoCentavos || b.antesCentavos - a.antesCentavos)
}

const DIFERENCA_QUE_IMPORTA = 2000

/** Quanto mudou, ou zero quando é menos de R$ 20 ou de 20%. */
export function mudanca({ gastoCentavos, antesCentavos }: GastoDaCategoria): number {
  const diferenca = gastoCentavos - antesCentavos
  const pequena =
    Math.abs(diferenca) < DIFERENCA_QUE_IMPORTA || Math.abs(diferenca) * 5 < Math.abs(antesCentavos)
  return pequena ? 0 : diferenca
}

/** O mês pela metade só se compara com o mesmo pedaço do mês anterior. */
export function ateOMesmoDia<T extends { data: string }>(
  doMesAnterior: readonly T[],
  mesAnterior: string,
  hoje: string,
): T[] {
  const limite = dataNoMes(mesAnterior, Number(hoje.slice(8)))
  return doMesAnterior.filter((l) => l.data <= limite)
}

export interface Guardado {
  valorCentavos: number
  /** Falso quando o dinheiro é de outra pessoa e só está com você. */
  meu: boolean
}

export interface Patrimonio {
  contasCentavos: number
  guardadoCentavos: number
  /** O que já foi comprado nos cartões e falta pagar. Zero ou negativo. */
  cartoesCentavos: number
  totalCentavos: number
  /** Está com você, mas não é seu. Nunca entra no total. */
  deOutrosCentavos: number
}

export function calcularPatrimonio(
  contas: readonly { cartao: boolean; saldoCentavos: number }[],
  guardados: readonly Guardado[],
): Patrimonio {
  const somar = (cartao: boolean) =>
    somarCentavos(contas.filter((c) => c.cartao === cartao).map((c) => c.saldoCentavos))
  const guardar = (meu: boolean) =>
    somarCentavos(guardados.filter((g) => g.meu === meu).map((g) => g.valorCentavos))
  const contasCentavos = somar(false)
  const guardadoCentavos = guardar(true)
  const cartoesCentavos = somar(true)
  return {
    contasCentavos,
    guardadoCentavos,
    cartoesCentavos,
    totalCentavos: contasCentavos + guardadoCentavos + cartoesCentavos,
    deOutrosCentavos: guardar(false),
  }
}
