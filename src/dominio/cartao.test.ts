import { describe, expect, it } from 'vitest'
import {
  dividirEmParcelas,
  faturaDaCompra,
  faturaDepoisDaTroca,
  faturaEmFoco,
  fechamentoDaFatura,
  minhaParteDoPagamento,
  montarParcelas,
  mudaOMesDasFaturas,
  parcelasDoEscopo,
  prepararLancamento,
  resumirFatura,
  vencimentoDaFatura,
} from './cartao'
import { somarCentavos } from './dinheiro'

const cartao = (diaFechamento: number, diaVencimento: number) => ({ diaFechamento, diaVencimento })

describe('faturaDaCompra', () => {
  it.each([
    ['2026-12-19', 20, 28, '2026-12'],
    ['2026-12-20', 20, 28, '2027-01'],
    ['2026-12-27', 28, 5, '2027-01'],
    ['2026-12-28', 28, 5, '2027-02'],
    ['2027-02-27', 31, 10, '2027-03'],
    ['2027-02-28', 31, 10, '2027-04'],
  ])('compra em %s, fecha %i, vence %i: fatura %s', (data, fecha, vence, fatura) => {
    expect(faturaDaCompra(data, cartao(fecha, vence))).toBe(fatura)
  })

  it('fecha e vence nos dias certos, mesmo em mês curto', () => {
    expect(fechamentoDaFatura('2027-01', cartao(28, 5))).toBe('2026-12-28')
    expect(fechamentoDaFatura('2027-03', cartao(31, 10))).toBe('2027-02-28')
    expect(vencimentoDaFatura('2027-02', cartao(20, 30))).toBe('2027-02-28')
  })
})

describe('parcelas', () => {
  it('a sobra vai para as primeiras e a soma é o total', () => {
    expect(dividirEmParcelas(10000, 3)).toEqual([3334, 3333, 3333])
    for (const vezes of [2, 7, 48]) expect(somarCentavos(dividirEmParcelas(9999, vezes))).toBe(9999)
    expect(() => dividirEmParcelas(100, 49)).toThrow(RangeError)
  })

  const compra = {
    tipo: 'saida' as const,
    valorCentavos: -10000,
    data: '2027-01-31',
    mes: '2027-01',
    descricao: 'Tênis',
    contaId: 'c',
    categoriaId: 'compras',
    transferenciaId: null,
    ocultoNasAnalises: false,
  }

  it('contam da data da compra, cada uma na sua fatura', () => {
    const campos = montarParcelas('p', compra, 3, cartao(6, 13)).map((d) => d.campos)
    expect(campos.map((c) => c.data)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31'])
    expect(campos.map((c) => c.faturaMes)).toEqual(['2027-02', '2027-03', '2027-04'])
    expect(campos.map((c) => c.valorCentavos)).toEqual([-3334, -3333, -3333])
    expect(montarParcelas('p', compra, 2, undefined)[1]).toMatchObject({
      id: 'p_2',
      campos: { faturaMes: null, parcelaNumero: 2, parcelaTotal: 2, mes: '2027-02' },
    })
  })

  it('a mudança alcança só esta, esta e as próximas, ou todas', () => {
    const todas = [1, 2, 3].map((parcelaNumero) => ({ parcelaNumero }))
    const numeros = (escopo: 'esta' | 'proximas' | 'todas') =>
      parcelasDoEscopo(todas, 2, escopo).map((p) => p.parcelaNumero)
    expect([numeros('esta'), numeros('proximas'), numeros('todas')]).toEqual([
      [2],
      [2, 3],
      [1, 2, 3],
    ])
  })
})

describe('resumirFatura', () => {
  const nubank = cartao(6, 13)
  const compra = { tipo: 'saida' as const, valorCentavos: -10000 }
  const estorno = { tipo: 'entrada' as const, valorCentavos: 2000 }
  const pagou = (valorCentavos: number) => ({ tipo: 'transferencia' as const, valorCentavos })
  const em = (hoje: string, ...lancamentos: Parameters<typeof resumirFatura>[0][number][]) =>
    resumirFatura(lancamentos, '2027-01', nubank, hoje)

  it('soma compras menos estornos, e o pagamento não é compra', () => {
    expect(em('2027-01-07', compra, estorno, pagou(3000))).toMatchObject({
      totalCentavos: 8000,
      pagoCentavos: 3000,
      faltaCentavos: 5000,
      situacao: 'fechada',
    })
  })

  it('passa por aberta, fechada, vencida e paga', () => {
    expect(em('2027-01-05', compra).situacao).toBe('aberta')
    expect(em('2027-01-06', compra).situacao).toBe('fechada')
    expect(em('2027-01-13', compra).situacao).toBe('fechada')
    expect(em('2027-01-14', compra).situacao).toBe('vencida')
    expect(em('2027-01-14', compra, pagou(10500))).toMatchObject({
      situacao: 'paga',
      faltaCentavos: 0,
    })
    expect(em('2027-01-14')).toMatchObject({ situacao: 'vazia', totalCentavos: 0 })
  })

  it('a que fechou e falta pagar vem antes da aberta', () => {
    const aberta = resumirFatura([compra], '2027-02', nubank, '2027-01-10')
    expect(faturaEmFoco([em('2027-01-10', compra)], aberta).mes).toBe('2027-01')
    expect(faturaEmFoco([em('2027-01-10', compra, pagou(10000))], aberta).mes).toBe('2027-02')
  })
})

describe('minhaParteDoPagamento', () => {
  it.each([
    // pago, falta minha, de outros, minha parte
    [10000, 4000, 6000, 4000],
    [7000, 4000, 6000, 4000],
    [3000, 4000, 6000, 3000],
    [12000, 4000, 6000, 6000],
    [10000, 0, 6000, 4000],
    [10000, 10000, 0, 10000],
  ])('de %i pagos, com %i meus e %i de outros: %i', (pago, falta, outros, parte) => {
    expect(minhaParteDoPagamento(pago, falta, outros)).toBe(parte)
  })
})

describe('trocar os dias do cartão', () => {
  it('reconhece a troca que renomeia as faturas', () => {
    expect(mudaOMesDasFaturas(cartao(20, 5), cartao(20, 28))).toBe(true)
    expect(mudaOMesDasFaturas(cartao(20, 28), cartao(15, 28))).toBe(false)
  })

  it('a compra não volta para uma fatura que já fechou', () => {
    const trocar = (data: string) =>
      faturaDepoisDaTroca(data, cartao(20, 28), cartao(25, 28), '2026-12-22')
    expect(trocar('2026-12-21')).toBe('2027-01')
    expect(trocar('2027-01-26')).toBe('2027-02')
  })
})

describe('prepararLancamento', () => {
  const contas = [
    { id: 'conta', tipo: 'corrente', diaFechamento: null, diaVencimento: null },
    { id: 'cartao', tipo: 'cartao', diaFechamento: 6, diaVencimento: 13 },
  ]
  const comuns = { valorCentavos: 1000, data: '2027-01-10', descricao: 'x' }
  const gasto = (contaId: string) => ({
    ...comuns,
    tipo: 'saida' as const,
    contaId,
    categoriaId: 'lazer',
    ocultoNasAnalises: false,
  })
  const pagar = {
    ...comuns,
    tipo: 'transferencia' as const,
    contaId: 'conta',
    contaDestinoId: 'cartao',
  }
  const faturas = (...p: Parameters<typeof prepararLancamento>) =>
    prepararLancamento(...p).map((d) => d.campos.faturaMes)

  it('só o cartão tem fatura', () => {
    expect(faturas('x', gasto('conta'), contas)).toEqual([null])
    expect(faturas('x', gasto('cartao'), contas)).toEqual(['2027-02'])
    expect(faturas('x', gasto('cartao'), contas, { vezes: 2 })).toEqual(['2027-02', '2027-03'])
  })

  it('o pagamento quita a última que fechou, ou a que foi escolhida', () => {
    expect(faturas('x', pagar, contas)).toEqual([null, '2027-01'])
    const pagamento = { contaId: 'cartao', faturaMes: '2027-02' }
    expect(faturas('x', pagar, contas, { pagamento })).toEqual([null, '2027-02'])
  })

  it('editar sem mudar data nem conta não mexe na fatura', () => {
    const antes = [{ id: 'x', data: '2027-01-10', contaId: 'cartao' }]
    expect(faturas('x', gasto('cartao'), contas, { antes })).toEqual([undefined])
    expect(faturas('x', gasto('conta'), contas, { antes })).toEqual([null])
  })

  it('corrigir o dia do pagamento não o leva para outra fatura', () => {
    const antes = [
      { id: 'x_origem', data: '2026-12-01', contaId: 'conta' },
      { id: 'x_destino', data: '2026-12-01', contaId: 'cartao' },
    ]
    expect(faturas('x', pagar, contas, { antes })).toEqual([null, undefined])
  })
})
