// Regras de docs/dominio.md, seção "Parceladas".
import { type ContaComDias, diasDoCartao, faturaDaCompra, vencimentoDaFatura } from './cartao'
import { dataNoMes, mesDaData, somarMesesAoMes } from './datas'
import { somarCentavos } from './dinheiro'
import { mesesEntre } from './plano'
import type { FixoDoResumo } from './resumoDoMes'

export interface ParcelaLancada {
  tipo: string
  valorCentavos: number
  descricao: string
  contaId: string
  faturaMes: string | null
  parcelamentoId: string | null
  parcelaTotal: number | null
  recorrenciaId: string | null
}

export interface Parcelada<F> {
  id: string
  descricao: string
  contaId: string | null
  /** O que falta, do mais próximo ao mais distante, sem sinal. Vazio quando já terminou. */
  parcelas: { mes: string; centavos: number }[]
  /** Em quantas vezes foi a compra. Nulo quando só se sabe quantas faltam. */
  total: number | null
  /** O cadastro, quando é um gasto fixo com fim. */
  fixo: F | null
}

const cartaoDe = (contas: readonly ContaComDias[], contaId: string | null) =>
  diasDoCartao(contas.find((c) => c.id === contaId))

/** A parcela no cartão falta até o dia em que a fatura dela vence. */
function aindaFalta(
  mes: string,
  contaId: string | null,
  contas: readonly ContaComDias[],
  hoje: string,
) {
  const cartao = cartaoDe(contas, contaId)
  return cartao ? vencimentoDaFatura(mes, cartao) >= hoje : mes >= mesDaData(hoje)
}

const porMes = (a: { mes: string }, b: { mes: string }) => a.mes.localeCompare(b.mes)

/** A que termina antes vem primeiro; o que já terminou ou está parado vai para o fim. */
function emOrdem<F extends { ativa: boolean }>(parceladas: Parcelada<F>[]): Parcelada<F>[] {
  const chave = (p: Parcelada<F>) =>
    `${estaCorrendo(p) ? 0 : 1} ${p.parcelas.at(-1)?.mes ?? ''} ${p.descricao}`
  return parceladas.sort((a, b) => chave(a).localeCompare(chave(b)))
}

/** O que é meu e tem hora para acabar: compras em parcelas e gastos fixos com último mês. */
export function listarParceladas<F extends FixoDoResumo & { descricao: string }>(
  lancamentos: readonly ParcelaLancada[],
  fixos: readonly F[],
  contas: readonly ContaComDias[],
  hoje: string,
): Parcelada<F>[] {
  const compras = new Map<string, Parcelada<F>>()
  const doFixo = new Map<string, Parcelada<F>['parcelas']>()
  for (const l of lancamentos) {
    if (l.tipo !== 'saida' || l.faturaMes === null) continue
    if (!aindaFalta(l.faturaMes, l.contaId, contas, hoje)) continue
    const parcela = { mes: l.faturaMes, centavos: -l.valorCentavos }
    if (l.parcelamentoId !== null) {
      const { descricao, contaId, parcelaTotal: total } = l
      const id = l.parcelamentoId
      const compra = compras.get(id) ?? { id, descricao, contaId, total, parcelas: [], fixo: null }
      compra.parcelas.push(parcela)
      compras.set(id, compra)
    } else if (l.recorrenciaId !== null) {
      doFixo.set(l.recorrenciaId, [...(doFixo.get(l.recorrenciaId) ?? []), parcela])
    }
  }

  const dosFixos = fixos.flatMap((fixo): Parcelada<F>[] => {
    if (fixo.tipo !== 'saida' || fixo.fim === null) return []
    const cartao = cartaoDe(contas, fixo.contaId)
    const porLancar = Array.from(
      { length: Math.max(0, mesesEntre(fixo.geradoAte, fixo.fim)) },
      (_, i) => {
        const mes = somarMesesAoMes(fixo.geradoAte, i + 1)
        return {
          mes: cartao ? faturaDaCompra(dataNoMes(mes, fixo.dia), cartao) : mes,
          centavos: fixo.valorCentavos,
        }
      },
    )
    const { id, descricao, contaId } = fixo
    // As já lançadas entram se a fatura delas ainda não venceu.
    const parcelas = [...(doFixo.get(id) ?? []), ...porLancar]
    return [{ id, descricao, contaId, parcelas, total: null, fixo }]
  })

  const todas = [...compras.values(), ...dosFixos]
  for (const { parcelas } of todas) parcelas.sort(porMes)
  return emOrdem(todas)
}

/** Ainda vai ser cobrada: não terminou, nem está desativada. */
export const estaCorrendo = (p: Parcelada<{ ativa: boolean }>) =>
  p.parcelas.length > 0 && (p.fixo?.ativa ?? true)

const aCobrar = (parceladas: readonly Parcelada<{ ativa: boolean }>[]) =>
  parceladas.filter(estaCorrendo).flatMap((p) => p.parcelas)

export const restanteDasParceladas = (parceladas: readonly Parcelada<{ ativa: boolean }>[]) =>
  somarCentavos(aCobrar(parceladas).map((p) => p.centavos))

/** Quanto falta pagar de parcela em cada mês, até a última acabar. */
export function preverParcelas(parceladas: readonly Parcelada<{ ativa: boolean }>[]) {
  const parcelas = aCobrar(parceladas).sort(porMes)
  const [primeira, ultima] = [parcelas[0], parcelas.at(-1)]
  if (!primeira || !ultima) return []
  return Array.from({ length: mesesEntre(primeira.mes, ultima.mes) + 1 }, (_, i) => {
    const mes = somarMesesAoMes(primeira.mes, i)
    return {
      mes,
      centavos: somarCentavos(parcelas.filter((p) => p.mes === mes).map((p) => p.centavos)),
    }
  })
}
