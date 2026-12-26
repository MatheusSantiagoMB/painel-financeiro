import { describe, expect, it } from 'vitest'
import {
  comoDividas,
  comoLancamentos,
  faltaAteOMes,
  mesesDevidos,
  parcelaNoMes,
  parcelasAnotadas,
  resumoDoDevedor,
  separarFatura,
  ultimoMes,
} from './devedores'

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

describe('faltaAteOMes', () => {
  it('soma os atrasados e o mês, sem o que ainda vem', () => {
    expect(faltaAteOMes(dividas, [], '2027-01')).toBe(22550)
    expect(faltaAteOMes(dividas, [{ valorCentavos: 12000 }], '2027-01')).toBe(10550)
    expect(faltaAteOMes(dividas, [], '2026-11')).toBe(0)
  })
})

describe('separarFatura', () => {
  const divida = { id: 'a', contaId: 'roxo', primeiroMes: '2027-01', vezes: 2 }
  const leo = {
    id: 'leo',
    nome: 'Leo',
    dividas: [
      { ...divida, valorCentavos: 30000 },
      { ...divida, contaId: 'verde', valorCentavos: 500 },
      { ...divida, contaId: null, valorCentavos: 700 },
    ],
  }
  it('minha parte mais a do amigo dá o total do banco, só deste cartão', () => {
    const fatura = separarFatura(
      120000,
      [leo, { ...leo, id: 'bia', dividas: [] }],
      'roxo',
      '2027-02',
    )
    expect(fatura.totalCentavos).toBe(150000)
    expect(fatura.deOutros).toHaveLength(1)
    expect(fatura.deOutros[0]).toMatchObject({ nome: 'Leo', centavos: 30000 })
    expect(separarFatura(120000, [leo], 'roxo', '2027-03').totalCentavos).toBe(120000)
  })
})

describe('trocar o dono da compra', () => {
  const parcela = (n: number, valorCentavos: number, faturaMes: string) => ({
    id: `x_${n}`,
    descricao: 'Tênis',
    valorCentavos,
    faturaMes,
    parcelaNumero: n,
    parcelaTotal: 3,
  })
  it('junta as parcelas iguais e separa a que tem um centavo a mais', () => {
    const compras = [
      parcela(3, -3333, '2027-03'),
      parcela(1, -3334, '2027-01'),
      parcela(2, -3333, '2027-02'),
    ]
    const novas = comoDividas(compras, 'roxo')
    expect(
      novas.map((d) => [d.id, d.campos.valorCentavos, d.campos.primeiroMes, d.campos.vezes]),
    ).toEqual([
      ['x_1_outra', 3334, '2027-01', 1],
      ['x_2_outra', 3333, '2027-02', 2],
    ])
    expect(novas.map((d) => [d.campos.parcelaNumero, d.campos.parcelaTotal])).toEqual([
      [1, 3],
      [2, 3],
    ])
    // Um mês pulado não pode virar parcela seguida.
    expect(
      comoDividas([parcela(1, -3334, '2027-01'), parcela(3, -3334, '2027-03')], 'roxo'),
    ).toHaveLength(2)
  })
  it('recusa estorno e compra fora de fatura', () => {
    expect(() => comoDividas([parcela(1, 500, '2027-01')], 'roxo')).toThrow(RangeError)
    expect(() => comoDividas([{ ...parcela(1, -5, ''), faturaMes: null }], 'roxo')).toThrow()
  })

  it('de volta para mim: um gasto por parcela, cada um na sua fatura', () => {
    const cartao = { diaFechamento: 6, diaVencimento: 13 }
    const divida = {
      id: 'd',
      descricao: 'Passagem',
      valorCentavos: 9000,
      primeiroMes: '2027-01',
      vezes: 2,
    }
    const destino = { contaId: 'roxo', categoriaId: 'lazer', cartao, hoje: '2026-12-26' }
    const [primeiro, segundo] = comoLancamentos(divida, destino)
    expect(primeiro).toMatchObject({
      id: 'd_2027-01',
      campos: { valorCentavos: -9000, data: '2026-12-26', faturaMes: '2027-01', parcelaTotal: 2 },
    })
    expect(segundo?.campos).toMatchObject({ data: '2027-01-06', mes: '2027-01', parcelaNumero: 2 })
    expect(comoLancamentos({ ...divida, vezes: 1 }, destino)[0]?.campos.parcelamentoId).toBeNull()
    // A última de quatro continua sendo a 4 de 4.
    const ultima = { ...divida, vezes: 1, parcelaNumero: 4, parcelaTotal: 4 }
    expect(comoLancamentos(ultima, destino)[0]?.campos).toMatchObject({
      parcelamentoId: 'd',
      parcelaNumero: 4,
      parcelaTotal: 4,
    })
  })
})

describe('número da parcela', () => {
  const noMeio = {
    valorCentavos: 100,
    primeiroMes: '2027-01',
    vezes: 8,
    parcelaNumero: 5,
    parcelaTotal: 12,
  }
  it('segue a fatura do banco e para na última', () => {
    expect(parcelaNoMes(noMeio, '2027-01')).toEqual({ numero: 5, total: 12 })
    expect(parcelaNoMes(noMeio, '2027-03')).toEqual({ numero: 7, total: 12 })
    expect(parcelaNoMes(noMeio, '2026-12')).toEqual({ numero: 5, total: 12 })
    expect(parcelaNoMes(noMeio, '2028-12')).toEqual({ numero: 12, total: 12 })
  })
  it('sem o número anotado, conta da primeira; de uma vez só, não tem', () => {
    const antiga = { valorCentavos: 100, primeiroMes: '2027-01', vezes: 3 }
    expect(parcelaNoMes(antiga, '2027-02')).toEqual({ numero: 2, total: 3 })
    expect(parcelaNoMes({ ...antiga, vezes: 1 }, '2027-01')).toBeNull()
  })
  it('anota as que faltam, sem repetir as que estão em outra anotação', () => {
    expect(parcelasAnotadas(5, 12)).toBe(8)
    expect(parcelasAnotadas(5, 12, noMeio)).toBe(8)
    // Só a primeira de três: as outras duas têm um centavo a menos e ficam na outra anotação.
    const primeira = { ...noMeio, vezes: 1, parcelaNumero: 1, parcelaTotal: 3 }
    expect(parcelasAnotadas(1, 3, primeira)).toBe(1)
  })
})
