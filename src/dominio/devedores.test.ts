import { describe, expect, it } from 'vitest'
import { mesesDevidos, resumoDoDevedor, ultimoMes } from './devedores'

const dividas = [
  { valorCentavos: 10000, primeiroMes: '2026-12', vezes: 3 },
  { valorCentavos: 2550, primeiroMes: '2027-01', vezes: 1 },
]

describe('mesesDevidos', () => {
  it('espalha as parcelas pelos meses e atravessa o ano', () => {
    expect(mesesDevidos(dividas, []).map((m) => [m.mes, m.totalCentavos])).toEqual([
      ['2026-12', 10000],
      ['2027-01', 12550],
      ['2027-02', 10000],
    ])
    expect(ultimoMes({ valorCentavos: 1, primeiroMes: '2026-12', vezes: 3 })).toBe('2027-02')
  })

  it('o recebido quita o mês mais antigo primeiro, mesmo em partes', () => {
    const recebidos = [{ valorCentavos: 6000 }, { valorCentavos: 5000 }]
    expect(mesesDevidos(dividas, recebidos).map((m) => m.faltaCentavos)).toEqual([0, 11550, 10000])
  })
})

describe('resumoDoDevedor', () => {
  it('separa o atrasado do que ainda vai vencer', () => {
    expect(resumoDoDevedor(dividas, [{ valorCentavos: 4000 }], '2027-01')).toMatchObject({
      proximo: { mes: '2026-12', totalCentavos: 10000, faltaCentavos: 6000 },
      atrasadoCentavos: 6000,
      totalCentavos: 28550,
      adiantadoCentavos: 0,
    })
  })

  it('o mês atual não é atraso', () => {
    expect(resumoDoDevedor(dividas, [], '2026-12').atrasadoCentavos).toBe(0)
  })

  it('tudo pago, pago a mais e sem dívida', () => {
    expect(resumoDoDevedor(dividas, [{ valorCentavos: 33000 }], '2027-06')).toEqual({
      proximo: null,
      atrasadoCentavos: 0,
      totalCentavos: 0,
      adiantadoCentavos: 450,
      meses: [],
    })
    expect(resumoDoDevedor([], [], '2027-06').proximo).toBeNull()
  })
})
