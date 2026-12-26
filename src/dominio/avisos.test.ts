import { describe, expect, it } from 'vitest'
import { montarAvisos } from './avisos'
import { resumoDoDevedor } from './devedores'

const divida = (primeiroMes: string) => [{ valorCentavos: 5000, primeiroMes, vezes: 1 }]
const pessoa = (nome: string, primeiroMes: string) => ({
  nome,
  resumo: resumoDoDevedor(divida(primeiroMes), [], '2027-01'),
})
const nada = { mesAtual: '2027-01', devedores: [], vencendo: [] }

describe('montarAvisos', () => {
  it('sem nada a dizer, não aparece', () => {
    expect(montarAvisos(nada)).toEqual([])
    expect(montarAvisos({ ...nada, devedores: [pessoa('Leo', '2027-02')] })).toEqual([])
  })

  it('quem deve do mês atual é cobrança; de antes, é atraso', () => {
    expect(montarAvisos({ ...nada, devedores: [pessoa('Leo', '2027-01')] })).toEqual([
      { tipo: 'cobrar', nome: 'Leo', centavos: 5000 },
    ])
    expect(montarAvisos({ ...nada, devedores: [pessoa('Leo', '2026-12')] })).toEqual([
      { tipo: 'atrasado', nome: 'Leo', centavos: 5000 },
    ])
  })

  it('mostra só três, com o atraso primeiro', () => {
    const avisos = montarAvisos({
      ...nada,
      devedores: [pessoa('Ana', '2027-01'), pessoa('Bia', '2027-01'), pessoa('Leo', '2026-12')],
      vencendo: [{ valorCentavos: 100 }],
    })
    expect(avisos.map((a) => a.tipo)).toEqual(['atrasado', 'cobrar', 'cobrar'])
  })

  it('soma o que vence nos próximos dias', () => {
    const vencendo = [{ valorCentavos: 590 }, { valorCentavos: 16500 }]
    expect(montarAvisos({ ...nada, vencendo })).toEqual([
      { tipo: 'vence', quantos: 2, centavos: 17090 },
    ])
  })
})
