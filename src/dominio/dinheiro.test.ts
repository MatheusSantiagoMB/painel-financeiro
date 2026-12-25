import { describe, expect, it } from 'vitest'
import { formatarDinheiro, LIMITE_CENTAVOS, lerDinheiro } from './dinheiro'

describe('lerDinheiro', () => {
  it.each([
    ['25,90', 2590],
    ['1.234,56', 123456],
    ['1234,56', 123456],
    ['1.234', 123400],
    ['R$ 10', 1000],
    ['R$\u00a010,00', 1000],
    ['  7 ', 700],
    ['0,5', 50],
    ['0,01', 1],
    ['0', 0],
    ['0,29', 29],
    ['999.999.999,99', LIMITE_CENTAVOS],
  ])('lê "%s" como %i centavos', (texto, centavos) => {
    expect(lerDinheiro(texto)).toBe(centavos)
  })

  it.each(['10.5', '1,234', 'abc', '', ',50', '10,', '-10', '1.23.456', '1e3', '1.000.000.000,00'])(
    'recusa "%s"',
    (texto) => {
      expect(lerDinheiro(texto)).toBeNull()
    },
  )
})

describe('formatarDinheiro', () => {
  // O Intl separa "R$" do número com espaço que não quebra linha.
  const formatar = (...args: Parameters<typeof formatarDinheiro>) =>
    formatarDinheiro(...args).replaceAll('\u00a0', ' ')

  it.each([
    [0, 'R$ 0,00'],
    [1, 'R$ 0,01'],
    [50, 'R$ 0,50'],
    [123456, 'R$ 1.234,56'],
    [-2590, '−R$ 25,90'],
    [LIMITE_CENTAVOS, 'R$ 999.999.999,99'],
  ])('escreve %i como "%s"', (centavos, texto) => {
    expect(formatar(centavos)).toBe(texto)
  })

  it('mostra o sinal quando pedido, menos no zero', () => {
    expect(formatar(2590, { sinal: true })).toBe('+R$ 25,90')
    expect(formatar(-2590, { sinal: true })).toBe('−R$ 25,90')
    expect(formatar(0, { sinal: true })).toBe('R$ 0,00')
  })

  it('recusa centavo quebrado', () => {
    expect(() => formatarDinheiro(25.9)).toThrow(RangeError)
  })
})
