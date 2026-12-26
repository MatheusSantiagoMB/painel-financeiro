import { describe, expect, it } from 'vitest'
import { montarAvisos } from './avisos'
import { resumirFatura } from './cartao'
import { resumoDoDevedor } from './devedores'

const divida = (primeiroMes: string) => [{ valorCentavos: 5000, primeiroMes, vezes: 1 }]
const pessoa = (nome: string, primeiroMes: string) => ({
  nome,
  resumo: resumoDoDevedor(divida(primeiroMes), [], '2027-01'),
})
const nada = { hoje: '2027-01-08', mesAtual: '2027-01', cartoes: [], devedores: [], vencendo: [] }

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

  const cartao = (hoje: string, pagoCentavos = 0, usadoCentavos = 0) => ({
    nome: 'Azul',
    limiteCentavos: 100000,
    usadoCentavos,
    fatura: resumirFatura(
      [
        { tipo: 'saida', valorCentavos: -5000 },
        { tipo: 'transferencia', valorCentavos: pagoCentavos },
      ],
      '2027-01',
      { diaFechamento: 6, diaVencimento: 13 },
      hoje,
    ),
  })
  const daFatura = (hoje: string, pago = 0) =>
    montarAvisos({ ...nada, hoje, cartoes: [cartao(hoje, pago)] })

  it('a fatura avisa 5 dias antes e depois de vencer, até ser paga', () => {
    expect(daFatura('2027-01-07')).toEqual([])
    expect(daFatura('2027-01-08')).toMatchObject([{ tipo: 'fatura', centavos: 5000 }])
    expect(daFatura('2027-01-14')).toMatchObject([{ tipo: 'fatura', vencida: true }])
    expect(daFatura('2027-01-14', 5000)).toEqual([])
  })

  it('o limite avisa a partir de 80%', () => {
    const com = (usado: number) =>
      montarAvisos({ ...nada, cartoes: [cartao('2027-01-08', 5000, usado)] })
    expect(com(79999)).toEqual([])
    expect(com(80000)).toEqual([{ tipo: 'limite', nome: 'Azul', centavos: 20000, percentual: 80 }])
  })
})
