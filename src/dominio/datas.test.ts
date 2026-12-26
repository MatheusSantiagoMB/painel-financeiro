import { describe, expect, it } from 'vitest'
import {
  dataNoMes,
  dataValida,
  formatarData,
  formatarMes,
  hoje,
  mesDaData,
  somarDias,
  somarMeses,
  somarMesesAoMes,
  ultimoDiaDoMes,
} from './datas'

describe('hoje', () => {
  it('usa o dia de São Paulo, e não o de Londres', () => {
    expect(hoje(new Date('2026-12-26T02:59:59Z'))).toBe('2026-12-25')
    expect(hoje(new Date('2026-12-26T03:00:00Z'))).toBe('2026-12-26')
  })
  it('acerta a virada do ano', () => {
    expect(hoje(new Date('2027-01-01T01:00:00Z'))).toBe('2026-12-31')
  })
})

describe('dataValida', () => {
  it.each(['2026-12-25', '2028-02-29', '2000-02-29', '2027-01-31'])('aceita %s', (data) => {
    expect(dataValida(data)).toBe(true)
  })
  it.each([
    '2027-02-29',
    '2100-02-29',
    '2026-02-31',
    '2026-04-31',
    '2026-13-01',
    '2026-00-10',
    '2026-12-00',
    '25/12/2026',
    '2026-1-5',
    '',
  ])('recusa "%s"', (data) => {
    expect(dataValida(data)).toBe(false)
  })
})

describe('meses', () => {
  it.each([
    ['2026-02', 28],
    ['2028-02', 29],
    ['2026-04', 30],
    ['2026-12', 31],
  ])('%s tem %i dias', (mes, dias) => {
    expect(ultimoDiaDoMes(mes)).toBe(dias)
  })

  it('dia que não existe vira o último do mês', () => {
    expect(dataNoMes('2027-02', 31)).toBe('2027-02-28')
    expect(dataNoMes('2028-02', 31)).toBe('2028-02-29')
    expect(dataNoMes('2027-03', 5)).toBe('2027-03-05')
  })

  it('soma meses sem perder o dia original', () => {
    expect(somarMeses('2027-01-31', 0)).toBe('2027-01-31')
    expect(somarMeses('2027-01-31', 1)).toBe('2027-02-28')
    expect(somarMeses('2027-01-31', 2)).toBe('2027-03-31')
  })

  it('atravessa o ano para a frente e para trás', () => {
    expect(somarMesesAoMes('2026-12', 1)).toBe('2027-01')
    expect(somarMesesAoMes('2027-01', -1)).toBe('2026-12')
    expect(somarMesesAoMes('2026-12', 48)).toBe('2030-12')
  })

  it('tira o mês da data', () => {
    expect(mesDaData('2026-12-25')).toBe('2026-12')
    expect(() => mesDaData('2026-02-31')).toThrow(RangeError)
  })
})

describe('formatos de tela', () => {
  it('escreve no padrão brasileiro, sem mudar o dia', () => {
    expect(formatarData('2026-12-25')).toBe('25/12/2026')
    expect(formatarMes('2027-03')).toBe('março de 2027')
  })
})

it('somarDias atravessa mês, ano e fevereiro bissexto', () => {
  expect(somarDias('2026-12-25', 0)).toBe('2026-12-25')
  expect(somarDias('2026-12-28', 7)).toBe('2027-01-04')
  expect(somarDias('2028-02-28', 1)).toBe('2028-02-29')
  expect(somarDias('2027-01-31', 60)).toBe('2027-04-01')
})
