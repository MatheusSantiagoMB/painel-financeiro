import { describe, expect, it } from 'vitest'
import {
  acharReserva,
  climaDoMes,
  type FixoDoResumo,
  guardadoDoSalario,
  type LancamentoDoResumo,
  mesDoInicio,
  ondeMaisGasto,
  resumirMes,
  separarPorTipo,
} from './resumoDoMes'

const contas = [
  { id: 'azul', tipo: 'corrente', diaFechamento: null, diaVencimento: null },
  { id: 'roxo', tipo: 'cartao', diaFechamento: 6, diaVencimento: 13 },
]
const categorias = [
  { id: 'lazer', nome: 'Lazer', tipo: 'saida' as const },
  { id: 'salario', nome: 'Salário', tipo: 'entrada' as const },
]
const l = (mudancas: Partial<LancamentoDoResumo>): LancamentoDoResumo => ({
  id: 'l',
  tipo: 'saida',
  valorCentavos: -1000,
  data: '2027-01-10',
  descricao: 'x',
  contaId: 'azul',
  categoriaId: 'lazer',
  transferenciaId: null,
  ocultoNasAnalises: false,
  origem: 'manual',
  recorrenciaId: null,
  parcelamentoId: null,
  ...mudancas,
})
const salario: FixoDoResumo = {
  id: 'sal',
  descricao: 'Salário',
  tipo: 'entrada' as const,
  valorCentavos: 500000,
  dia: 5,
  ativa: true,
  geradoAte: '2026-12',
  fim: null,
  contaId: 'azul',
  categoriaId: 'salario',
}
const fixo = {
  ...salario,
  id: 'net',
  tipo: 'saida' as const,
  valorCentavos: 10000,
  categoriaId: 'lazer',
}
const vazio = {
  mes: '2027-01',
  mesAtual: '2027-01',
  contas,
  categorias,
  fixos: [salario],
  doMes: [],
  dasFaturas: [],
  guardadoCentavos: 0,
}

describe('resumirMes', () => {
  it('soma fixas, variáveis e casa, e diz quanto sobra do salário', () => {
    const resumo = resumirMes({
      ...vazio,
      fixos: [salario, fixo],
      doMes: [
        l({ valorCentavos: -2000 }),
        l({ valorCentavos: -5000, origem: 'casa' }),
        l({ valorCentavos: -9999, tipo: 'transferencia', transferenciaId: 't' }),
      ],
      dasFaturas: [
        l({ contaId: 'roxo', valorCentavos: -30000 }),
        l({ contaId: 'roxo', valorCentavos: -4000, origem: 'recorrencia', recorrenciaId: 'app' }),
      ],
      guardadoCentavos: 50000,
    })
    expect(resumo).toEqual({
      salarioCentavos: 500000,
      outrasEntradasCentavos: 0,
      fixasCentavos: 14000,
      parceladasCentavos: 0,
      variaveisCentavos: 32000,
      daCasaCentavos: 5000,
      despesasCentavos: 51000,
      guardadoCentavos: 50000,
      comprometidoCentavos: 101000,
      disponivelCentavos: 399000,
      percentual: 20,
    })
  })

  it('compra e pagamento do cartão contam uma vez só, no mês da fatura', () => {
    const resumo = resumirMes({
      ...vazio,
      // Comprado em janeiro, vence em fevereiro.
      doMes: [l({ contaId: 'roxo', valorCentavos: -7000 })],
      dasFaturas: [
        l({ contaId: 'roxo', valorCentavos: -3000, data: '2026-12-20' }),
        l({ contaId: 'roxo', valorCentavos: 3000, tipo: 'transferencia', transferenciaId: 'p' }),
        l({ contaId: 'roxo', valorCentavos: 500, tipo: 'entrada' }),
      ],
    })
    expect(resumo.despesasCentavos).toBe(2500)
  })

  it('o fixo pesa uma vez: previsto ou lançado, e no cartão pela fatura', () => {
    const noCartao = { ...fixo, id: 'app', contaId: 'roxo', valorCentavos: 4000 }
    const fixas = (fixos: FixoDoResumo[], doMes: LancamentoDoResumo[] = []) =>
      resumirMes({ ...vazio, fixos, doMes }).fixasCentavos
    const jaLancado = l({ valorCentavos: -10000, origem: 'recorrencia', recorrenciaId: 'net' })
    expect(fixas([fixo])).toBe(10000)
    expect(fixas([{ ...fixo, geradoAte: '2027-01' }], [jaLancado])).toBe(10000)
    // Dia 5 de janeiro ainda cai na fatura de janeiro; dia 20, só na de fevereiro.
    expect(fixas([noCartao])).toBe(4000)
    expect(fixas([{ ...noCartao, dia: 20 }])).toBe(0)
    expect(fixas([{ ...noCartao, dia: 20, geradoAte: '2026-11' }])).toBe(4000)
    expect(fixas([{ ...fixo, ativa: false }])).toBe(0)
    expect(fixas([{ ...fixo, fim: '2026-12' }])).toBe(0)
  })

  it('o salário não dobra quando já foi lançado, pelo app ou à mão', () => {
    const entrada = l({ tipo: 'entrada', valorCentavos: 510000, categoriaId: 'salario' })
    const automatico = { ...entrada, origem: 'recorrencia', recorrenciaId: 'sal' }
    const com = (doMes: LancamentoDoResumo[]) => resumirMes({ ...vazio, doMes })
    expect(com([automatico])).toMatchObject({ salarioCentavos: 510000, outrasEntradasCentavos: 0 })
    expect(com([entrada])).toMatchObject({ salarioCentavos: 0, outrasEntradasCentavos: 510000 })
    // Um dinheiro extra não tira o salário da conta.
    expect(com([{ ...entrada, categoriaId: null, valorCentavos: 100 }])).toMatchObject({
      salarioCentavos: 500000,
      outrasEntradasCentavos: 100,
    })
  })

  it('duas entradas fixas na mesma categoria: lançar uma não some com a outra', () => {
    const vale = { ...salario, id: 'vale', valorCentavos: 200000 }
    const lancado = l({
      tipo: 'entrada',
      valorCentavos: 200000,
      categoriaId: 'salario',
      origem: 'recorrencia',
      recorrenciaId: 'vale',
    })
    const fixos = [salario, vale]
    expect(resumirMes({ ...vazio, fixos }).salarioCentavos).toBe(700000)
    expect(resumirMes({ ...vazio, fixos, doMes: [lancado] }).salarioCentavos).toBe(700000)
  })

  it('mês que já passou só tem o salário que foi lançado', () => {
    expect(resumirMes({ ...vazio, mes: '2026-03' }).salarioCentavos).toBe(0)
    expect(resumirMes({ ...vazio, mes: '2027-02' }).salarioCentavos).toBe(500000)
  })

  it('parcelas e fixos com fim ficam à parte, sem mudar o total', () => {
    const curso = { ...fixo, id: 'curso', fim: '2027-03' }
    const doMes = [l({ valorCentavos: -10000, origem: 'recorrencia', recorrenciaId: 'curso' })]
    const dasFaturas = [
      l({ contaId: 'roxo', valorCentavos: -3334, parcelamentoId: 'tenis' }),
      l({ contaId: 'roxo', valorCentavos: -700 }),
    ]
    const esperado = {
      fixasCentavos: 10000,
      parceladasCentavos: 13334,
      variaveisCentavos: 700,
      despesasCentavos: 24034,
    }
    expect(resumirMes({ ...vazio, fixos: [fixo, curso], dasFaturas })).toMatchObject(esperado)
    const lancado = { ...curso, geradoAte: '2027-01' }
    expect(resumirMes({ ...vazio, fixos: [fixo, lancado], doMes, dasFaturas })).toMatchObject(
      esperado,
    )
  })

  it('sem salário não há percentual, e gastar demais fica negativo', () => {
    const resumo = resumirMes({ ...vazio, fixos: [], doMes: [l({})] })
    expect(resumo).toMatchObject({ disponivelCentavos: -1000, percentual: null })
  })
})

describe('mesDoInicio', () => {
  it('só vai para o mês seguinte quando nenhuma fatura vence neste', () => {
    expect(mesDoInicio('2026-12', { nestaCentavos: 0, naProximaCentavos: 500 })).toBe('2027-01')
    expect(mesDoInicio('2026-12', { nestaCentavos: 1, naProximaCentavos: 500 })).toBe('2026-12')
    expect(mesDoInicio('2026-12', { nestaCentavos: 0, naProximaCentavos: 0 })).toBe('2026-12')
  })
})

describe('reserva', () => {
  it('só o que saiu do salário no mês reduz o que há para gastar', () => {
    const m = (valorCentavos: number, data: string, doSalario: boolean) => ({
      valorCentavos,
      data,
      doSalario,
    })
    const movimentos = [
      m(50000, '2027-01-05', true),
      m(900000, '2027-01-05', false),
      m(20000, '2026-12-05', true),
      m(-10000, '2027-01-20', true),
    ]
    expect(guardadoDoSalario(movimentos, '2027-01')).toBe(40000)
  })
  it('acha a do app e, sem ela, a antiga pelo nome', () => {
    const viagem = { id: 'a', nome: 'Viagem' }
    const antiga = { id: 'b', nome: 'Minha Reserva' }
    expect(acharReserva([viagem, antiga])).toBe(antiga)
    expect(acharReserva([antiga, { id: 'reserva', nome: 'Caixinha' }])?.id).toBe('reserva')
    expect(acharReserva([viagem])).toBeUndefined()
  })
})

describe('separarPorTipo', () => {
  it('cada compra da fatura cai em um tipo só, e a soma é a da fatura', () => {
    const compras = [
      l({ id: 'a', origem: 'recorrencia', recorrenciaId: 'netflix', valorCentavos: -5000 }),
      l({ id: 'b', origem: 'recorrencia', recorrenciaId: 'curso', valorCentavos: -4000 }),
      l({ id: 'c', parcelamentoId: 'p', valorCentavos: -3000 }),
      l({ id: 'd', valorCentavos: -2000 }),
      l({ id: 'e', tipo: 'entrada', valorCentavos: 500 }),
    ]
    const fixos = [
      { id: 'netflix', fim: null },
      { id: 'curso', fim: '2027-05' },
    ]
    expect(separarPorTipo(compras, fixos).map((g) => [g.tipo, g.centavos])).toEqual([
      ['fixas', 5000],
      ['parceladas', 7000],
      ['variaveis', 1500],
    ])
  })
})

describe('ondeMaisGasto', () => {
  const dados = {
    ...vazio,
    categorias: [...categorias, { id: 'comer', nome: 'Comer fora', tipo: 'saida' as const }],
    fixos: [salario, { ...fixo, descricao: 'Streaming' }],
    doMes: [
      l({ descricao: 'Feira', categoriaId: 'comer', valorCentavos: -5000 }),
      l({ descricao: 'Oculto', ocultoNasAnalises: true, valorCentavos: -7000 }),
      l({ descricao: 'Pix', tipo: 'transferencia', categoriaId: null, transferenciaId: 't' }),
    ],
    dasFaturas: [
      l({ contaId: 'roxo', descricao: 'Lanche', categoriaId: 'comer', valorCentavos: -9000 }),
      l({ contaId: 'roxo', descricao: 'lanche', categoriaId: 'comer', valorCentavos: -7000 }),
      l({
        contaId: 'roxo',
        descricao: 'Lanche',
        categoriaId: 'comer',
        tipo: 'entrada',
        valorCentavos: 1000,
      }),
      l({ contaId: 'roxo', descricao: 'Antiga', categoriaId: 'apagada', valorCentavos: -500 }),
    ],
  }
  it('ordena do maior ao menor, junta o mesmo nome e soma igual às despesas do mês', () => {
    const gastos = ondeMaisGasto(dados)
    expect(gastos.map((g) => [g.categoriaId, g.centavos, g.percentual])).toEqual([
      ['comer', 20000, 66],
      ['lazer', 10000, 33],
      [null, 500, 2],
    ])
    expect(gastos[0]?.itens).toEqual([
      { descricao: 'Lanche', vezes: 2, centavos: 15000 },
      { descricao: 'Feira', vezes: 1, centavos: 5000 },
    ])
    expect(gastos.reduce((soma, g) => soma + g.centavos, 0)).toBe(
      resumirMes(dados).despesasCentavos,
    )
  })
  it('mês sem despesa não mostra nada', () => {
    expect(ondeMaisGasto({ ...vazio, fixos: [] })).toEqual([])
  })
})

describe('climaDoMes', () => {
  it('folgado até 79%, apertado de 80% em diante e passou só quando falta dinheiro', () => {
    expect(climaDoMes({ disponivelCentavos: 2100, percentual: 79 })).toBe('folgado')
    expect(climaDoMes({ disponivelCentavos: 2000, percentual: 80 })).toBe('apertado')
    expect(climaDoMes({ disponivelCentavos: 0, percentual: 100 })).toBe('apertado')
    expect(climaDoMes({ disponivelCentavos: -1, percentual: 100 })).toBe('passou')
  })
})
