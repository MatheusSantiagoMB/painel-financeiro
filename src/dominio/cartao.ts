// Regras de docs/dominio.md, seções "Cartão de crédito" e "Parcelas".
import { dataNoMes, mesDaData, somarMeses, somarMesesAoMes } from './datas'
import { somarCentavos } from './dinheiro'
import {
  type CamposLancamento,
  type DadosLancamento,
  montarLancamentos,
  type TipoLancamento,
} from './lancamentos'

export interface DiasDoCartao {
  diaFechamento: number
  diaVencimento: number
}

export const LIMITE_DE_PARCELAS = 48

export const vencimentoDaFatura = (mes: string, cartao: DiasDoCartao) =>
  dataNoMes(mes, cartao.diaVencimento)

const fechaEVenceNoMesmoMes = (cartao: DiasDoCartao) => cartao.diaFechamento < cartao.diaVencimento

/** A fatura leva o mês em que vence. Se fecha depois do dia de vencer, fechou no mês anterior. */
export function fechamentoDaFatura(mes: string, cartao: DiasDoCartao): string {
  return dataNoMes(
    fechaEVenceNoMesmoMes(cartao) ? mes : somarMesesAoMes(mes, -1),
    cartao.diaFechamento,
  )
}

/** Compra no dia do fechamento já cai na fatura seguinte. */
export function faturaDaCompra(data: string, cartao: DiasDoCartao): string {
  let mes = mesDaData(data)
  while (data >= fechamentoDaFatura(mes, cartao)) mes = somarMesesAoMes(mes, 1)
  return mes
}

/** A sobra de centavos vai para as primeiras: 100,00 em 3x = 33,34 + 33,33 + 33,33. */
export function dividirEmParcelas(totalCentavos: number, vezes: number): number[] {
  if (!Number.isInteger(vezes) || vezes < 1 || vezes > LIMITE_DE_PARCELAS) {
    throw new RangeError(`Número de parcelas inválido: ${vezes}`)
  }
  const base = Math.trunc(totalCentavos / vezes)
  const sobra = totalCentavos - base * vezes
  return Array.from({ length: vezes }, (_, i) => base + (i < sobra ? 1 : 0))
}

export interface CamposDeParcela extends CamposLancamento {
  faturaMes: string | null
  parcelamentoId: string
  parcelaNumero: number
  parcelaTotal: number
}

/** Uma compra em várias vezes: um lançamento por mês, sempre contado da data da compra. */
export function montarParcelas(
  id: string,
  compra: CamposLancamento,
  vezes: number,
  cartao: DiasDoCartao | undefined,
): { id: string; campos: CamposDeParcela }[] {
  const valores = dividirEmParcelas(Math.abs(compra.valorCentavos), vezes)
  const primeira = cartao ? faturaDaCompra(compra.data, cartao) : null
  return valores.map((valor, i) => {
    const data = somarMeses(compra.data, i)
    return {
      id: `${id}_${i + 1}`,
      campos: {
        ...compra,
        valorCentavos: compra.valorCentavos < 0 ? -valor : valor,
        data,
        mes: mesDaData(data),
        faturaMes: primeira && somarMesesAoMes(primeira, i),
        parcelamentoId: id,
        parcelaNumero: i + 1,
        parcelaTotal: vezes,
      },
    }
  })
}

export type Escopo = 'esta' | 'proximas' | 'todas'

/** As parcelas que uma edição ou exclusão alcança. */
export function parcelasDoEscopo<T extends { parcelaNumero: number | null }>(
  parcelas: readonly T[],
  numero: number,
  escopo: Escopo,
): T[] {
  return parcelas.filter(({ parcelaNumero }) => {
    if (escopo === 'todas') return true
    return escopo === 'esta' ? parcelaNumero === numero : (parcelaNumero ?? 0) >= numero
  })
}

interface DaFatura {
  tipo: TipoLancamento
  valorCentavos: number
}

export type SituacaoDaFatura = 'aberta' | 'fechada' | 'vencida' | 'paga' | 'vazia'

export interface ResumoDaFatura {
  mes: string
  fecha: string
  vence: string
  totalCentavos: number
  pagoCentavos: number
  /** Nunca negativo: pagar a mais não vira dívida. */
  faltaCentavos: number
  situacao: SituacaoDaFatura
}

/** Pagamento é a transferência que entra no cartão. Todo o resto é compra ou estorno. */
export function resumirFatura(
  lancamentos: readonly DaFatura[],
  mes: string,
  cartao: DiasDoCartao,
  hoje: string,
): ResumoDaFatura {
  const soma = (lista: readonly DaFatura[]) => somarCentavos(lista.map((l) => l.valorCentavos))
  const compras = lancamentos.filter((l) => l.tipo !== 'transferencia')
  const totalCentavos = 0 - soma(compras)
  const pagoCentavos = soma(lancamentos.filter((l) => l.tipo === 'transferencia'))
  const fecha = fechamentoDaFatura(mes, cartao)
  const vence = vencimentoDaFatura(mes, cartao)
  const faltaCentavos = Math.max(0, totalCentavos - pagoCentavos)
  const situacao = (): SituacaoDaFatura => {
    if (hoje < fecha) return 'aberta'
    if (compras.length === 0) return 'vazia'
    if (faltaCentavos === 0) return 'paga'
    return hoje > vence ? 'vencida' : 'fechada'
  }
  return { mes, fecha, vence, totalCentavos, pagoCentavos, faltaCentavos, situacao: situacao() }
}

/** A que pede atenção: a mais antiga que já fechou e falta pagar ou, sem ela, a que está aberta. */
export function faturaEmFoco(
  fechadas: readonly ResumoDaFatura[],
  aberta: ResumoDaFatura,
): ResumoDaFatura {
  return fechadas.find((f) => f.faltaCentavos > 0) ?? aberta
}

/** Se a troca de dias daria outro mês a todas as faturas, juntando a que fechou com a aberta. */
export const mudaOMesDasFaturas = (antes: DiasDoCartao, depois: DiasDoCartao) =>
  fechaEVenceNoMesmoMes(antes) !== fechaEVenceNoMesmoMes(depois)

/** A fatura de uma compra depois da troca de dias. Nunca volta para uma que já tinha fechado. */
export function faturaDepoisDaTroca(
  data: string,
  antes: DiasDoCartao,
  depois: DiasDoCartao,
  hoje: string,
): string {
  const [nova, aberta] = [faturaDaCompra(data, depois), faturaDaCompra(hoje, antes)]
  if (nova < aberta) return aberta
  return nova
}

/**
 * Quanto do pagamento é do dono do cartão. O que passa do que ele deve é a parte de quem usa o
 * cartão, que entra e sai sem contar no saldo.
 */
export const minhaParteDoPagamento = (
  pagoCentavos: number,
  minhaFaltaCentavos: number,
  deOutrosCentavos: number,
) => pagoCentavos - Math.min(Math.max(0, pagoCentavos - minhaFaltaCentavos), deOutrosCentavos)

/** A fatura que um pagamento feito nessa data quita: a última que já tinha fechado. */
export const faturaQuePaga = (data: string, cartao: DiasDoCartao) =>
  somarMesesAoMes(faturaDaCompra(data, cartao), -1)

export interface ContaComDias {
  id: string
  tipo: string
  diaFechamento: number | null
  diaVencimento: number | null
}

/** Os dias do cartão, ou nada se a conta não for um. */
export function diasDoCartao(conta: ContaComDias | undefined): DiasDoCartao | undefined {
  if (conta?.tipo !== 'cartao' || conta.diaFechamento === null || conta.diaVencimento === null) {
    return undefined
  }
  return { diaFechamento: conta.diaFechamento, diaVencimento: conta.diaVencimento }
}

interface Opcoes {
  vezes?: number
  /** O que está no banco, na edição. Sem mudar data nem conta, a fatura fica a mesma. No pagamento,
   * basta a conta: corrigir o dia não o leva para outra fatura. */
  antes?: readonly { id: string; data: string; contaId: string }[]
  /** O pagamento de uma fatura escolhida, em vez da última que fechou. */
  pagamento?: { contaId: string; faturaMes: string } | undefined
}

/** O que vai para o banco: um lançamento, as duas pontas ou as parcelas, cada um na sua fatura. */
export function prepararLancamento(
  id: string,
  dados: DadosLancamento,
  contas: readonly ContaComDias[],
  { vezes = 1, antes = [], pagamento }: Opcoes = {},
): { id: string; campos: CamposLancamento & { faturaMes?: string | null } }[] {
  const documentos = montarLancamentos(id, dados)
  const cartaoDe = (contaId: string) => diasDoCartao(contas.find((c) => c.id === contaId))
  const [compra] = documentos
  if (compra && dados.tipo === 'saida' && vezes > 1) {
    return montarParcelas(id, compra.campos, vezes, cartaoDe(dados.contaId))
  }
  return documentos.map(({ id: doDocumento, campos }) => {
    const { data, contaId, tipo, valorCentavos } = campos
    const ehPagamento = tipo === 'transferencia' && valorCentavos > 0
    const igual = antes.some(
      (a) => a.id === doDocumento && a.contaId === contaId && (a.data === data || ehPagamento),
    )
    if (igual) return { id: doDocumento, campos }
    const cartao = cartaoDe(contaId)
    const fatura = (): string | null => {
      if (!cartao) return null
      if (!ehPagamento) return faturaDaCompra(data, cartao)
      return pagamento?.contaId === contaId ? pagamento.faturaMes : faturaQuePaga(data, cartao)
    }
    return { id: doDocumento, campos: { ...campos, faturaMes: fatura() } }
  })
}
