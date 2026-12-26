import { describe, expect, it } from 'vitest'
import {
  listarParceladas,
  listarParceladasDeOutro,
  type ParcelaLancada,
  preverParcelas,
  restanteDasParceladas,
} from './parceladas'
import type { FixoDoResumo } from './resumoDoMes'

const contas = [
  { id: 'azul', tipo: 'corrente', diaFechamento: null, diaVencimento: null },
  { id: 'roxo', tipo: 'cartao', diaFechamento: 6, diaVencimento: 13 },
]
const parcela = (faturaMes: string, mudancas: Partial<ParcelaLancada> = {}): ParcelaLancada => ({
  tipo: 'saida',
  valorCentavos: -3333,
  descricao: 'Tênis',
  contaId: 'roxo',
  faturaMes,
  parcelamentoId: 'tenis',
  parcelaTotal: 4,
  recorrenciaId: null,
  ...mudancas,
})
const fixo: FixoDoResumo & { descricao: string } = {
  id: 'curso',
  descricao: 'Curso',
  tipo: 'saida',
  valorCentavos: 5000,
  dia: 2,
  ativa: true,
  geradoAte: '2026-12',
  fim: '2027-03',
  contaId: 'azul',
  categoriaId: 'educacao',
}
const tenis = [parcela('2027-03'), parcela('2027-01', { valorCentavos: -3334 }), parcela('2027-02')]
const hoje = '2026-12-26'
const meses = (p: { parcelas: { mes: string }[] } | undefined) => p?.parcelas.map((x) => x.mes)

describe('listarParceladas', () => {
  it('diz o que falta, em ordem', () => {
    const lista = listarParceladas(tenis, [], contas, hoje)
    expect(lista).toEqual([
      {
        id: 'tenis',
        descricao: 'Tênis',
        contaId: 'roxo',
        total: 4,
        fixo: null,
        parcelas: [
          { mes: '2027-01', centavos: 3334 },
          { mes: '2027-02', centavos: 3333 },
          { mes: '2027-03', centavos: 3333 },
        ],
      },
    ])
    expect(restanteDasParceladas(lista)).toBe(10000)
  })

  it('a parcela falta até o dia em que a fatura vence', () => {
    const faltam = (dia: string) => listarParceladas(tenis, [], contas, dia)[0]?.parcelas.length
    expect(faltam('2027-01-13')).toBe(3)
    expect(faltam('2027-01-14')).toBe(2)
    expect(faltam('2027-03-14')).toBeUndefined()
  })

  it('compra à vista, estorno e fixo sem fim não entram', () => {
    const lancamentos = [
      parcela('2027-01', { parcelamentoId: null }),
      parcela('2027-01', { tipo: 'entrada', valorCentavos: 500 }),
    ]
    expect(listarParceladas(lancamentos, [{ ...fixo, fim: null }], contas, hoje)).toEqual([])
  })

  it('fixo com fim: o que falta lançar e o que já está em fatura por vencer', () => {
    const [naConta] = listarParceladas([], [fixo], contas, hoje)
    expect(naConta).toMatchObject({ total: null, fixo })
    expect(meses(naConta)).toEqual(['2027-01', '2027-02', '2027-03'])
    const noCartao = { ...fixo, contaId: 'roxo', dia: 10 }
    const lancado = parcela('2027-01', { parcelamentoId: null, recorrenciaId: 'curso' })
    // A compra de 10/03 cai na fatura de abril.
    expect(meses(listarParceladas([lancado], [noCartao], contas, hoje)[0])).toEqual([
      '2027-01',
      '2027-02',
      '2027-03',
      '2027-04',
    ])
  })

  it('a que termina antes vem primeiro, e o que parou fica no fim e fora da soma', () => {
    const terminado = { ...fixo, id: 'fim', descricao: 'Antigo', fim: '2026-11' }
    const pausado = { ...fixo, id: 'pausa', descricao: 'Pausado', fim: '2027-01', ativa: false }
    const curto = { ...fixo, id: 'curto', descricao: 'Curto', fim: '2027-01' }
    const lista = listarParceladas(tenis, [terminado, pausado, curto], contas, hoje)
    expect(lista.map((p) => p.descricao)).toEqual(['Curto', 'Tênis', 'Antigo', 'Pausado'])
    expect(restanteDasParceladas(lista)).toBe(15000)
  })
})

const divida = {
  id: 'sofa',
  descricao: 'Sofá',
  contaId: 'roxo',
  valorCentavos: 20000,
  primeiroMes: '2026-12',
  vezes: 3,
}

describe('listarParceladasDeOutro', () => {
  it('só as parceladas que ainda vão vencer', () => {
    const aVista = { ...divida, id: 'vista', vezes: 1 }
    const paga = { ...divida, id: 'paga', primeiroMes: '2026-10', vezes: 2 }
    const lista = listarParceladasDeOutro([divida, aVista, paga], contas, hoje)
    expect(lista.map((p) => p.id)).toEqual(['sofa'])
    expect(meses(lista[0])).toEqual(['2027-01', '2027-02'])
  })

  it('a compra que mudou de dono volta a ser uma só, com o centavo a mais', () => {
    const partes = [
      { ...divida, id: 'b', valorCentavos: 3333, primeiroMes: '2027-02', vezes: 2 },
      { ...divida, id: 'a', valorCentavos: 3334, primeiroMes: '2027-01', vezes: 1 },
    ]
    const lista = listarParceladasDeOutro(partes, contas, hoje)
    expect(lista).toHaveLength(1)
    expect(restanteDasParceladas(lista)).toBe(10000)
  })
})

describe('preverParcelas', () => {
  it('mês a mês até a última, com o meu separado do de outros', () => {
    const minhas = listarParceladas(tenis, [{ ...fixo, ativa: false }], contas, hoje)
    const dele = listarParceladasDeOutro([{ ...divida, vezes: 6 }], contas, hoje)
    expect(preverParcelas(minhas, dele)).toEqual([
      { mes: '2027-01', minhasCentavos: 3334, deOutrosCentavos: 20000 },
      { mes: '2027-02', minhasCentavos: 3333, deOutrosCentavos: 20000 },
      { mes: '2027-03', minhasCentavos: 3333, deOutrosCentavos: 20000 },
      { mes: '2027-04', minhasCentavos: 0, deOutrosCentavos: 20000 },
      { mes: '2027-05', minhasCentavos: 0, deOutrosCentavos: 20000 },
    ])
    expect(preverParcelas([], [])).toEqual([])
  })
})
