import { describe, expect, it } from 'vitest'
import { contasAPagar } from './aPagar'
import { resumirFatura } from './cartao'

const HOJE = '2026-12-25'
const DIAS = { diaFechamento: 6, diaVencimento: 13 }
const fatura = (mes: string, centavos: number, pagoCentavos = 0) =>
  resumirFatura(
    [
      { tipo: 'saida', valorCentavos: -centavos },
      { tipo: 'transferencia', valorCentavos: pagoCentavos },
    ],
    mes,
    DIAS,
    HOJE,
  )
const fixo = (dia: number, valorCentavos: number, contaId = 'conta') => ({
  tipo: 'saida' as const,
  valorCentavos,
  contaId,
  dia,
  ativa: true,
  geradoAte: '2026-12',
  fim: null,
})
const cartao = (...faturas: ReturnType<typeof fatura>[]) => {
  const ultima = faturas.at(-1) ?? fatura('2027-01', 0)
  return { faturas, fatura: faturas.find((f) => f.faltaCentavos > 0) ?? ultima }
}

describe('contasAPagar', () => {
  it('soma as faturas e os fixos da conta, sem repetir o fixo do cartão', () => {
    const a = contasAPagar(
      [cartao(fatura('2027-01', 15000)), cartao(fatura('2027-01', 20000))],
      [fixo(10, 5000), fixo(1, 7000, 'roxo'), { ...fixo(28, 600), geradoAte: '2026-11' }],
      ['roxo'],
      HOJE,
    )
    expect(a).toMatchObject({ mes: '2027-01', fixosCentavos: 5600, totalCentavos: 40600 })
  })

  it('com uma fatura do mês já paga, ela fica zerada e a do outro cartão continua', () => {
    const a = contasAPagar(
      [
        cartao(fatura('2027-01', 15000, 15000), fatura('2027-02', 9000)),
        cartao(fatura('2027-01', 20000)),
      ],
      [],
      [],
      HOJE,
    )
    expect(a.mes).toBe('2027-01')
    expect(a.cartoes.map((c) => [c.fatura.situacao, c.faltaCentavos])).toEqual([
      ['aberta', 0],
      ['aberta', 20000],
    ])
  })

  it('a fatura atrasada entra junto com a do mês', () => {
    const a = contasAPagar(
      [cartao(fatura('2026-11', 3000), fatura('2026-12', 4000), fatura('2027-01', 9000))],
      [],
      [],
      HOJE,
    )
    expect(a).toMatchObject({ mes: '2026-12', totalCentavos: 7000 })
  })
})
