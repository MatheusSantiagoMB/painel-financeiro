import { describe, expect, it } from 'vitest'
import { ateOMesmoDia, calcularPatrimonio, gastosPorCategoria, mudanca } from './analise'
import { somarCentavos } from './dinheiro'
import { calcularTotais, type LancamentoBasico, separarPrevistos } from './lancamentos'

const categorias = [
  { id: 'lazer', nome: 'Lazer', tipo: 'saida' as const },
  { id: 'mercado', nome: 'Mercado', tipo: 'saida' as const },
  { id: 'salario', nome: 'Salário', tipo: 'entrada' as const },
]
const l = (valorCentavos: number, mudancas: Partial<LancamentoBasico> = {}): LancamentoBasico => ({
  id: 'x',
  tipo: valorCentavos < 0 ? 'saida' : 'entrada',
  valorCentavos,
  data: '2026-12-10',
  descricao: 'x',
  contaId: 'c',
  categoriaId: 'lazer',
  transferenciaId: null,
  ocultoNasAnalises: false,
  ...mudancas,
})

describe('gastosPorCategoria', () => {
  const mes = [
    l(-10000),
    l(3000), // estorno
    l(-9000, { categoriaId: 'mercado' }),
    l(-500, { categoriaId: 'apagada' }),
    l(-7000, { ocultoNasAnalises: true }),
    l(-4000, { tipo: 'transferencia', categoriaId: null, transferenciaId: 't' }),
    l(500000, { categoriaId: 'salario' }),
    l(-8000, { data: '2026-12-30' }), // previsto
  ]
  const { realizados } = separarPrevistos(mes, '2026-12-25')

  it('ordena, compara com o mês anterior e bate com o total da lista', () => {
    const antes = [l(-2000), l(-1000, { categoriaId: 'mercado' })]
    const gastos = gastosPorCategoria(realizados, antes, categorias)
    expect(gastos).toEqual([
      { categoriaId: 'mercado', gastoCentavos: 9000, antesCentavos: 1000, tamanho: 100 },
      { categoriaId: 'lazer', gastoCentavos: 7000, antesCentavos: 2000, tamanho: 78 },
      { categoriaId: null, gastoCentavos: 500, antesCentavos: 0, tamanho: 6 },
    ])
    expect(somarCentavos(gastos.map((g) => g.gastoCentavos))).toBe(
      calcularTotais(realizados, categorias).gastosCentavos,
    )
  })

  it('mudança pequena é ignorada', () => {
    const de = (gastoCentavos: number, antesCentavos: number) =>
      mudanca({ categoriaId: 'x', gastoCentavos, antesCentavos, tamanho: 0 })
    expect(de(11000, 10000)).toBe(0) // menos de R$ 20
    expect(de(103000, 100000)).toBe(0) // menos de 20%
    expect(de(15000, 10000)).toBe(5000)
    expect(de(0, 10000)).toBe(-10000)
    expect(de(2000, 0)).toBe(2000)
  })

  it('o mês anterior vai só até o mesmo dia', () => {
    const datas = ['2027-02-28', '2027-02-10'].map((data) => ({ data }))
    expect(ateOMesmoDia(datas, '2027-02', '2027-03-31')).toHaveLength(2)
    expect(ateOMesmoDia(datas, '2027-02', '2027-03-15')).toHaveLength(1)
  })
})

it('o patrimônio desconta o cartão e deixa de fora o dinheiro dos outros', () => {
  expect(
    calcularPatrimonio(
      [
        { cartao: false, saldoCentavos: 100000 },
        { cartao: true, saldoCentavos: -30000 },
      ],
      [
        { valorCentavos: 500000, meu: true },
        { valorCentavos: 900000, meu: false },
      ],
    ),
  ).toEqual({
    contasCentavos: 100000,
    guardadoCentavos: 500000,
    cartoesCentavos: -30000,
    totalCentavos: 570000,
    deOutrosCentavos: 900000,
  })
})
