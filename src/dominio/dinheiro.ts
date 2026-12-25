// Dinheiro é sempre um inteiro em centavos. Aqui não existe conta com decimal.

/** R$ 999.999.999,99 */
export const LIMITE_CENTAVOS = 99_999_999_999

// Milhar com ponto (1.234) ou sem ponto (1234); vírgula com uma ou duas casas.
const FORMATO = /^(?:R\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/i

/** Lê o que a pessoa digitou, sem sinal. Devolve centavos, ou null se não der para entender. */
export function lerDinheiro(texto: string): number | null {
  const partes = FORMATO.exec(texto.trim())
  if (!partes) return null
  const reais = (partes[1] ?? '').replaceAll('.', '')
  const centavos = (partes[2] ?? '').padEnd(2, '0')
  const total = Number(reais + centavos)
  return total <= LIMITE_CENTAVOS ? total : null
}

const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const reaisComSinal = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  signDisplay: 'exceptZero',
})

/** 123456 vira "R$ 1.234,56". Com `sinal`, valores positivos ganham "+". */
export function formatarDinheiro(centavos: number, opcoes: { sinal?: boolean } = {}): string {
  if (!Number.isSafeInteger(centavos)) {
    throw new RangeError(`Valor em centavos precisa ser inteiro: ${centavos}`)
  }
  const digitos = String(Math.abs(centavos)).padStart(3, '0')
  // O Intl aceita o número como texto, então nada passa por decimal.
  const numero =
    `${centavos < 0 ? '-' : ''}${digitos.slice(0, -2)}.${digitos.slice(-2)}` as `${number}`
  return (opcoes.sinal ? reaisComSinal : reais).format(numero).replace('-', '−')
}
