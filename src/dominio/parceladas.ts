// Regras de docs/dominio.md, seção "Parceladas".
import { type ContaComDias, diasDoCartao, faturaDaCompra, vencimentoDaFatura } from './cartao'
import { dataNoMes, mesDaData } from './datas'
import { somarCentavos } from './dinheiro'
import { mesesEntre } from './plano'
import type { FixoDoResumo } from './resumoDoMes'

export interface ParcelaLancada {
  tipo: string
  valorCentavos: number
  descricao: string
  contaId: string
  categoriaId: string | null
  faturaMes: string | null
  parcelamentoId: string | null
  parcelaTotal: number | null
  recorrenciaId: string | null
}

export interface Parcelada<F> {
  id: string
  descricao: string
  contaId: string
  categoriaId: string | null
  /** Zero quando já terminou. */
  faltam: number
  /** Em quantas vezes foi a compra. Nulo no gasto fixo com fim, que só sabe quantas faltam. */
  total: number | null
  /** A próxima parcela, sem sinal. */
  porMesCentavos: number
  restanteCentavos: number
  /** O mês em que a última parcela é paga. */
  termina: string
  /** A fatura da próxima parcela. Nulo no gasto fixo. */
  faturaMes: string | null
  /** O cadastro, quando é um gasto fixo com fim. */
  fixo: F | null
}

/**
 * Tudo que tem hora para acabar: as compras em parcelas e os gastos fixos com último mês. A parcela
 * no cartão falta até o dia em que a fatura dela vence. A que termina antes vem primeiro; o que já
 * terminou ou está parado vai para o fim.
 */
export function listarParceladas<F extends FixoDoResumo & { descricao: string }>(
  lancamentos: readonly ParcelaLancada[],
  fixos: readonly F[],
  contas: readonly ContaComDias[],
  hoje: string,
): Parcelada<F>[] {
  const cartaoDe = (contaId: string) => diasDoCartao(contas.find((c) => c.id === contaId))
  const aPagar = lancamentos.filter(({ tipo, faturaMes, contaId }) => {
    if (tipo !== 'saida' || faturaMes === null) return false
    const cartao = cartaoDe(contaId)
    return cartao ? vencimentoDaFatura(faturaMes, cartao) >= hoje : faturaMes >= mesDaData(hoje)
  })

  const compras = new Map<string, (ParcelaLancada & { faturaMes: string })[]>()
  for (const l of aPagar) {
    if (l.parcelamentoId === null || l.faturaMes === null) continue
    const parcela = { ...l, faturaMes: l.faturaMes }
    compras.set(l.parcelamentoId, [...(compras.get(l.parcelamentoId) ?? []), parcela])
  }
  const dasCompras = [...compras].flatMap(([id, parcelas]): Parcelada<F>[] => {
    const emOrdem = parcelas.sort((a, b) => a.faturaMes.localeCompare(b.faturaMes))
    const proxima = emOrdem[0]
    const ultima = emOrdem.at(-1)
    if (!proxima || !ultima) return []
    return [
      {
        id,
        descricao: proxima.descricao,
        contaId: proxima.contaId,
        categoriaId: proxima.categoriaId,
        faltam: emOrdem.length,
        total: proxima.parcelaTotal,
        porMesCentavos: -proxima.valorCentavos,
        restanteCentavos: -somarCentavos(emOrdem.map((p) => p.valorCentavos)),
        termina: ultima.faturaMes,
        faturaMes: proxima.faturaMes,
        fixo: null,
      },
    ]
  })

  const dosFixos = fixos.flatMap((fixo): Parcelada<F>[] => {
    if (fixo.tipo !== 'saida' || fixo.fim === null) return []
    const cartao = cartaoDe(fixo.contaId)
    const porLancar = Math.max(0, mesesEntre(fixo.geradoAte, fixo.fim))
    // Já lançadas, mas em fatura que ainda não venceu.
    const lancadas = aPagar.filter((l) => l.recorrenciaId === fixo.id).map((l) => -l.valorCentavos)
    return [
      {
        id: fixo.id,
        descricao: fixo.descricao,
        contaId: fixo.contaId,
        categoriaId: fixo.categoriaId,
        faltam: porLancar + lancadas.length,
        total: null,
        porMesCentavos: fixo.valorCentavos,
        restanteCentavos: porLancar * fixo.valorCentavos + somarCentavos(lancadas),
        termina: cartao ? faturaDaCompra(dataNoMes(fixo.fim, fixo.dia), cartao) : fixo.fim,
        faturaMes: null,
        fixo,
      },
    ]
  })

  const parada = (p: Parcelada<F>) => Number(!estaCorrendo(p))
  return [...dasCompras, ...dosFixos].sort(
    (a, b) =>
      parada(a) - parada(b) ||
      a.termina.localeCompare(b.termina) ||
      a.descricao.localeCompare(b.descricao),
  )
}

/** Ainda vai ser cobrada: não terminou, nem está desativada. */
export const estaCorrendo = (p: Parcelada<{ ativa: boolean }>) =>
  p.faltam > 0 && (p.fixo?.ativa ?? true)

export function totalDasParceladas(parceladas: readonly Parcelada<{ ativa: boolean }>[]) {
  const correndo = parceladas.filter(estaCorrendo)
  return {
    porMesCentavos: somarCentavos(correndo.map((p) => p.porMesCentavos)),
    restanteCentavos: somarCentavos(correndo.map((p) => p.restanteCentavos)),
  }
}
