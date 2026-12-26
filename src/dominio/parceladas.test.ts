import { describe, expect, it } from 'vitest'
import { listarParceladas, type ParcelaLancada, totalDasParceladas } from './parceladas'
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
  categoriaId: 'compras',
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

describe('listarParceladas', () => {
  it('conta o que falta, quanto e até quando', () => {
    expect(listarParceladas(tenis, [], contas, '2026-12-26')).toMatchObject([
      {
        descricao: 'Tênis',
        faltam: 3,
        total: 4,
        porMesCentavos: 3334,
        restanteCentavos: 10000,
        termina: '2027-03',
        faturaMes: '2027-01',
      },
    ])
  })

  it('a parcela falta até o dia em que a fatura vence', () => {
    const faltam = (hoje: string) => listarParceladas(tenis, [], contas, hoje)[0]?.faltam
    expect(faltam('2027-01-13')).toBe(3)
    expect(faltam('2027-01-14')).toBe(2)
    expect(faltam('2027-03-14')).toBeUndefined()
  })

  it('compra à vista, estorno e fixo sem fim não entram', () => {
    const lancamentos = [
      parcela('2027-01', { parcelamentoId: null }),
      parcela('2027-01', { tipo: 'entrada', valorCentavos: 500 }),
    ]
    const semFim = { ...fixo, fim: null }
    expect(listarParceladas(lancamentos, [semFim], contas, '2026-12-26')).toEqual([])
  })

  it('fixo com fim: o que falta lançar e o que já está em fatura por vencer', () => {
    expect(listarParceladas([], [fixo], contas, '2026-12-26')).toMatchObject([
      { faltam: 3, total: null, restanteCentavos: 15000, termina: '2027-03', fixo },
    ])
    const noCartao = { ...fixo, contaId: 'roxo', dia: 10 }
    const lancado = parcela('2027-01', {
      valorCentavos: -5000,
      parcelamentoId: null,
      recorrenciaId: 'curso',
    })
    // A compra de 10/03 cai na fatura de abril.
    expect(listarParceladas([lancado], [noCartao], contas, '2026-12-26')).toMatchObject([
      { faltam: 4, restanteCentavos: 20000, termina: '2027-04' },
    ])
  })

  it('a que termina antes vem primeiro, e o que parou fica no fim e fora da soma', () => {
    const terminado = { ...fixo, id: 'fim', descricao: 'Antigo', fim: '2026-11' }
    const pausado = { ...fixo, id: 'pausa', descricao: 'Pausado', fim: '2027-01', ativa: false }
    const curto = { ...fixo, id: 'curto', descricao: 'Curto', fim: '2027-01' }
    const lista = listarParceladas(tenis, [terminado, pausado, curto], contas, '2026-12-26')
    expect(lista.map((p) => p.descricao)).toEqual(['Curto', 'Tênis', 'Antigo', 'Pausado'])
    expect(totalDasParceladas(lista)).toEqual({ porMesCentavos: 8334, restanteCentavos: 15000 })
  })
})
