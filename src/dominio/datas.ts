// Data é texto AAAA-MM-DD e mês é texto AAAA-MM. O tipo Date só aparece para saber que dia é hoje.

const FORMATO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/
const FORMATO_MES = /^(\d{4})-(0[1-9]|1[0-2])$/

const NOMES_DOS_MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

const doisDigitos = (numero: number) => String(numero).padStart(2, '0')

function partesDoMes(mes: string): { ano: number; mes: number } {
  const partes = FORMATO_MES.exec(mes)
  if (!partes) throw new RangeError(`Mês inválido: ${mes}`)
  return { ano: Number(partes[1]), mes: Number(partes[2]) }
}

export function ultimoDiaDoMes(mes: string): number {
  const { ano, mes: numero } = partesDoMes(mes)
  if (numero === 2) {
    const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0
    return bissexto ? 29 : 28
  }
  return [4, 6, 9, 11].includes(numero) ? 30 : 31
}

export function dataValida(data: string): boolean {
  const partes = FORMATO_DATA.exec(data)
  if (!partes || !FORMATO_MES.test(data.slice(0, 7))) return false
  const dia = Number(partes[3])
  return dia >= 1 && dia <= ultimoDiaDoMes(data.slice(0, 7))
}

function exigirData(data: string): void {
  if (!dataValida(data)) throw new RangeError(`Data inválida: ${data}`)
}

/** "2026-12-25" vira "2026-12". */
export function mesDaData(data: string): string {
  exigirData(data)
  return data.slice(0, 7)
}

/** Monta a data; dia que não existe no mês vira o último dia. */
export function dataNoMes(mes: string, dia: number): string {
  return `${mes}-${doisDigitos(Math.min(dia, ultimoDiaDoMes(mes)))}`
}

export function somarMesesAoMes(mes: string, quantidade: number): string {
  const partes = partesDoMes(mes)
  const total = partes.ano * 12 + (partes.mes - 1) + quantidade
  return `${String(Math.floor(total / 12)).padStart(4, '0')}-${doisDigitos((total % 12) + 1)}`
}

/** Para parcelas, some sempre a partir da data original: 31/01 + 2 meses = 31/03. */
export function somarMeses(data: string, quantidade: number): string {
  exigirData(data)
  return dataNoMes(somarMesesAoMes(data.slice(0, 7), quantidade), Number(data.slice(8)))
}

const calendarioDeSaoPaulo = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** O dia no fuso de São Paulo, qualquer que seja o fuso do aparelho. */
export function hoje(agora: Date): string {
  const partes = Object.fromEntries(
    calendarioDeSaoPaulo.formatToParts(agora).map((parte) => [parte.type, parte.value]),
  )
  return `${partes.year}-${partes.month}-${partes.day}`
}

/** "2026-12-25" vira "25/12/2026". */
export function formatarData(data: string): string {
  exigirData(data)
  return data.split('-').reverse().join('/')
}

/** "2026-12" vira "dezembro de 2026". */
export function formatarMes(mes: string): string {
  const partes = partesDoMes(mes)
  return `${NOMES_DOS_MESES[partes.mes - 1]} de ${partes.ano}`
}

/** Soma dias a uma data, sem passar pelo fuso do aparelho. */
export function somarDias(data: string, dias: number): string {
  exigirData(data)
  let mes = data.slice(0, 7)
  let dia = Number(data.slice(8)) + dias
  while (dia > ultimoDiaDoMes(mes)) {
    dia -= ultimoDiaDoMes(mes)
    mes = somarMesesAoMes(mes, 1)
  }
  return dataNoMes(mes, dia)
}

/** "2026-12-25" vira "25/12". */
export const formatarDia = (data: string) => formatarData(data).slice(0, 5)

/** "2026-12" vira "dezembro". */
export const nomeDoMes = (mes: string) => formatarMes(mes).split(' ')[0] ?? ''

/** jan/2027 */
export const mesCurto = (mes: string) => `${nomeDoMes(mes).slice(0, 3)}/${mes.slice(0, 4)}`
