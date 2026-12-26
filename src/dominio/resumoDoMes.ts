// Regras de docs/dominio.md, seção "Resumo do mês".
import { type ContaComDias, diasDoCartao, faturaDaCompra } from './cartao'
import { dataNoMes, mesDaData, somarMesesAoMes } from './datas'
import { somarCentavos } from './dinheiro'
import { type CategoriaBasica, calcularTotais, type LancamentoBasico } from './lancamentos'
import type { FixoBasico } from './plano'

export interface LancamentoDoResumo extends LancamentoBasico {
  origem: string
  recorrenciaId: string | null
  parcelamentoId: string | null
}

export interface FixoDoResumo extends FixoBasico {
  id: string
  contaId: string
  categoriaId: string
}

interface Dados {
  mes: string
  /** O mês de hoje: antes dele, só vale a entrada que foi lançada. */
  mesAtual: string
  contas: readonly ContaComDias[]
  categorias: readonly CategoriaBasica[]
  fixos: readonly FixoDoResumo[]
  /** Os lançamentos com data no mês. Os de cartão são ignorados aqui: contam pela fatura. */
  doMes: readonly LancamentoDoResumo[]
  /** Os lançamentos das faturas que vencem no mês, também de cartão arquivado. */
  dasFaturas: readonly LancamentoDoResumo[]
  /** O que foi separado do salário para a reserva no mês. */
  guardadoCentavos: number
}

export interface ResumoDoMes {
  salarioCentavos: number
  outrasEntradasCentavos: number
  /** Sem os fixos com fim, que são parceladas. */
  fixasCentavos: number
  /** As parcelas do mês: compras em várias vezes e fixos com fim. */
  parceladasCentavos: number
  variaveisCentavos: number
  daCasaCentavos: number
  despesasCentavos: number
  guardadoCentavos: number
  /** Despesas do mês mais o que foi para a reserva. */
  comprometidoCentavos: number
  /** Negativo quando o mês já passou do que entra. */
  disponivelCentavos: number
  /** Inteiro, de 0 para cima. Nulo sem nenhuma entrada. */
  percentual: number | null
}

export type TipoDeDespesa = 'fixas' | 'parceladas' | 'variaveis' | 'casa'

/** Fixo com fim é parcelada. O que não é fixo, nem parcela, nem da casa é variável. */
export function tipoDaDespesa(
  l: Pick<LancamentoDoResumo, 'origem' | 'parcelamentoId' | 'recorrenciaId'>,
  fixos: readonly Pick<FixoDoResumo, 'id' | 'fim'>[],
): TipoDeDespesa {
  if (l.origem === 'casa') return 'casa'
  const comFim = fixos.some((f) => f.fim !== null && f.id === l.recorrenciaId)
  if (l.parcelamentoId !== null || comFim) return 'parceladas'
  return l.origem === 'recorrencia' ? 'fixas' : 'variaveis'
}

/** As minhas compras de uma fatura, por tipo, com o total de cada um. Tipo sem compra não vem. */
export function separarPorTipo<T extends LancamentoDoResumo>(
  compras: readonly T[],
  fixos: readonly Pick<FixoDoResumo, 'id' | 'fim'>[],
) {
  const tipos: TipoDeDespesa[] = ['fixas', 'parceladas', 'variaveis', 'casa']
  return tipos
    .map((tipo) => {
      const doTipo = compras.filter((l) => tipoDaDespesa(l, fixos) === tipo)
      return {
        tipo,
        compras: doTipo,
        centavos: 0 - somarCentavos(doTipo.map((l) => l.valorCentavos)),
      }
    })
    .filter((g) => g.compras.length > 0)
}

/** O fixo que ainda não virou lançamento e vai pesar neste mês. */
function aindaVem(fixo: FixoDoResumo, mes: string, contas: readonly ContaComDias[]): boolean {
  if (!fixo.ativa) return false
  const cartao = diasDoCartao(contas.find((c) => c.id === fixo.contaId))
  for (let m = somarMesesAoMes(fixo.geradoAte, 1); m <= mes; m = somarMesesAoMes(m, 1)) {
    if (fixo.fim !== null && m > fixo.fim) return false
    if (!cartao && m === mes) return true
    if (cartao && faturaDaCompra(dataNoMes(m, fixo.dia), cartao) === mes) return true
  }
  return false
}

/**
 * O mês pelo que sai do bolso: a compra no cartão pesa no mês em que a fatura vence, e o resto no
 * mês da data. Assim nada conta duas vezes. O que é de outra pessoa nem chega aqui.
 */
export function resumirMes(dados: Dados): ResumoDoMes {
  const { mes, contas, categorias, fixos, guardadoCentavos } = dados
  const cartoes = new Set(contas.filter((c) => c.tipo === 'cartao').map((c) => c.id))
  const daConta = dados.doMes.filter((l) => !cartoes.has(l.contaId))
  const compras = dados.dasFaturas.filter((l) => l.tipo !== 'transferencia')

  // Na fatura tudo é devido, mesmo o que a pessoa deixou fora dos gráficos.
  const gastos = (tipo: TipoDeDespesa) => {
    const serve = (l: LancamentoDoResumo) => tipoDaDespesa(l, fixos) === tipo
    return (
      calcularTotais(daConta.filter(serve), categorias).gastosCentavos -
      somarCentavos(compras.filter(serve).map((l) => l.valorCentavos))
    )
  }
  const pendentes = fixos.filter((f) => f.tipo === 'saida' && aindaVem(f, mes, contas))
  const previsto = (parcelado: boolean) =>
    somarCentavos(
      pendentes.filter((f) => (f.fim !== null) === parcelado).map((f) => f.valorCentavos),
    )
  const fixasCentavos = gastos('fixas') + previsto(false)
  const parceladasCentavos = gastos('parceladas') + previsto(true)
  const daCasaCentavos = gastos('casa')
  const variaveisCentavos = gastos('variaveis')
  const despesasCentavos = fixasCentavos + parceladasCentavos + variaveisCentavos + daCasaCentavos

  const entradas = (serve: (l: LancamentoDoResumo) => boolean) =>
    calcularTotais(daConta.filter(serve), categorias).entradasCentavos
  const outrasEntradasCentavos = entradas((l) => l.origem !== 'recorrencia')
  const jaLancadas = new Set(daConta.map((l) => l.recorrenciaId))
  const esperadas = fixos.filter(
    (f) =>
      mes >= dados.mesAtual &&
      f.tipo === 'entrada' &&
      f.ativa &&
      (f.fim === null || f.fim >= mes) &&
      !jaLancadas.has(f.id) &&
      // Quem lançou à mão o salário do mês e começou o fixo no seguinte não ganha duas vezes.
      !daConta.some(
        (l) =>
          l.tipo === 'entrada' && l.origem !== 'recorrencia' && l.categoriaId === f.categoriaId,
      ),
  )
  const salarioCentavos =
    entradas((l) => l.origem === 'recorrencia') +
    somarCentavos(esperadas.map((f) => f.valorCentavos))

  const entraCentavos = salarioCentavos + outrasEntradasCentavos
  const comprometidoCentavos = despesasCentavos + guardadoCentavos
  return {
    salarioCentavos,
    outrasEntradasCentavos,
    fixasCentavos,
    parceladasCentavos,
    variaveisCentavos,
    daCasaCentavos,
    despesasCentavos,
    guardadoCentavos,
    comprometidoCentavos,
    disponivelCentavos: entraCentavos - comprometidoCentavos,
    percentual:
      entraCentavos > 0
        ? Math.max(0, Math.floor((comprometidoCentavos * 100) / entraCentavos))
        : null,
  }
}

/**
 * O mês em que o Início abre. No fim do ano ou logo que se começa a usar, nenhuma fatura vence no
 * mês atual: o que importa já é a do mês que vem.
 */
export function mesDoInicio(
  mesAtual: string,
  faturas: { nestaCentavos: number; naProximaCentavos: number },
): string {
  const { nestaCentavos, naProximaCentavos } = faturas
  return nestaCentavos === 0 && naProximaCentavos > 0 ? somarMesesAoMes(mesAtual, 1) : mesAtual
}

/** O que saiu do salário do mês para a reserva. Depósito de dinheiro que já existia não conta. */
export const guardadoDoSalario = (
  movimentos: readonly { valorCentavos: number; data: string; doSalario: boolean }[],
  mes: string,
) =>
  somarCentavos(
    movimentos.filter((m) => m.doSalario && mesDaData(m.data) === mes).map((m) => m.valorCentavos),
  )

/** A caixinha do Início. A que o app cria tem id fixo; as antigas são achadas pelo nome. */
export const acharReserva = <T extends { id: string; nome: string }>(metas: readonly T[]) =>
  metas.find((m) => m.id === 'reserva') ?? metas.find((m) => /reserva/i.test(m.nome))
