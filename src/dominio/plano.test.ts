import { describe, expect, it } from 'vitest'
import {
  andamentoDaMeta,
  datasDevidas,
  type FixoBasico,
  gastosVariaveis,
  type LancamentoDoTeto,
  mesesEntre,
  programarNovo,
  proximosFixos,
  reativar,
  reprogramar,
  resumoDosFixos,
  situacaoDoTeto,
  terminou,
} from './plano'

const categorias = [
  { id: 'lazer', nome: 'Lazer', tipo: 'saida' as const },
  { id: 'saude', nome: 'Saúde', tipo: 'saida' as const },
  { id: 'salario', nome: 'Salário', tipo: 'entrada' as const },
]
const gasto = (mudancas: Partial<LancamentoDoTeto> = {}): LancamentoDoTeto => ({
  id: 'l',
  tipo: 'saida',
  valorCentavos: -1000,
  data: '2026-12-10',
  descricao: 'Cinema',
  contaId: 'c',
  categoriaId: 'lazer',
  transferenciaId: null,
  ocultoNasAnalises: false,
  origem: 'manual',
  parcelamentoId: null,
  ...mudancas,
})
const fixo = (mudancas: Partial<FixoBasico> = {}): FixoBasico => ({
  tipo: 'saida',
  valorCentavos: 5000,
  dia: 10,
  ativa: true,
  geradoAte: '2026-11',
  fim: null,
  ...mudancas,
})

describe('gastosVariaveis', () => {
  it('soma os gastos comuns e desconta o estorno', () => {
    const lista = [
      gasto(),
      gasto({ valorCentavos: -250 }),
      gasto({ tipo: 'entrada', valorCentavos: 300 }),
    ]
    expect(gastosVariaveis(lista, categorias, [])).toBe(950)
  })

  it.each<[string, Partial<LancamentoDoTeto>]>([
    ['gasto fixo', { origem: 'recorrencia' }],
    ['parte da casa', { origem: 'casa' }],
    ['parcela', { parcelamentoId: 'p' }],
    ['categoria deixada de fora', { categoriaId: 'saude' }],
    ['transferência', { tipo: 'transferencia', categoriaId: null, transferenciaId: 't' }],
    ['lançamento oculto', { ocultoNasAnalises: true }],
    ['entrada', { tipo: 'entrada', categoriaId: 'salario', valorCentavos: 500000 }],
  ])('não conta %s', (_, mudancas) => {
    expect(gastosVariaveis([gasto(mudancas)], categorias, ['saude'])).toBe(0)
  })
})

describe('situacaoDoTeto', () => {
  it('divide o que resta pelos dias que faltam', () => {
    // 1º de dezembro: 31 dias. 100000 * 7 / 31 = 22580,6
    expect(situacaoDoTeto(100000, 0, '2026-12-01')).toEqual({
      restaCentavos: 100000,
      porSemanaCentavos: 22580,
      percentual: 0,
      aviso: null,
    })
  })

  it('na última semana, a semana é tudo que resta', () => {
    expect(situacaoDoTeto(100000, 40000, '2026-12-25').porSemanaCentavos).toBe(60000)
    expect(situacaoDoTeto(100000, 40000, '2026-12-31').porSemanaCentavos).toBe(60000)
  })

  it.each([
    [79999, null, 79],
    [80000, 'perto', 80],
    [99999, 'perto', 99],
    [100000, 'acabou', 100],
    [100001, 'passou', 100],
    [142056, 'passou', 142],
  ])('com %i gastos de 100000, o aviso é %s', (gastoCentavos, aviso, percentual) => {
    expect(situacaoDoTeto(100000, gastoCentavos, '2026-12-10')).toMatchObject({ aviso, percentual })
  })

  it('estourado mostra quanto passou e zera a semana', () => {
    expect(situacaoDoTeto(100000, 142056, '2026-12-10')).toMatchObject({
      restaCentavos: -42056,
      porSemanaCentavos: 0,
    })
  })

  it('mais estorno que gasto não vira percentual negativo', () => {
    expect(situacaoDoTeto(100000, -500, '2026-12-10')).toMatchObject({ percentual: 0, aviso: null })
  })
})

describe('datasDevidas', () => {
  it('só devolve o dia que já chegou', () => {
    expect(datasDevidas(fixo(), '2026-12-09')).toEqual([])
    expect(datasDevidas(fixo(), '2026-12-10')).toEqual(['2026-12-10'])
  })

  it('recupera os meses em que o app não foi aberto', () => {
    expect(datasDevidas(fixo({ dia: 31 }), '2027-03-15')).toEqual([
      '2026-12-31',
      '2027-01-31',
      '2027-02-28',
    ])
  })

  it('para no último mês, não gera pausado e não repete o mês já gerado', () => {
    expect(datasDevidas(fixo({ fim: '2026-12' }), '2027-03-15')).toEqual(['2026-12-10'])
    expect(datasDevidas(fixo({ ativa: false }), '2027-03-15')).toEqual([])
    expect(datasDevidas(fixo({ geradoAte: '2026-12' }), '2026-12-31')).toEqual([])
  })

  it('quatro vezes a partir de janeiro dá quatro lançamentos e termina', () => {
    const parcelas = fixo({ geradoAte: '2026-12', fim: '2027-04' })
    expect(datasDevidas(parcelas, '2027-12-31')).toHaveLength(4)
    expect(terminou(parcelas)).toBe(false)
    expect(terminou({ ...parcelas, geradoAte: '2027-04' })).toBe(true)
  })
})

describe('programarNovo', () => {
  it('conta as vezes a partir do primeiro mês', () => {
    expect(programarNovo('2026-12-25', false, 4)).toEqual({ geradoAte: '2026-11', fim: '2027-03' })
    expect(programarNovo('2026-12-25', true, 4)).toEqual({ geradoAte: '2026-12', fim: '2027-04' })
    expect(programarNovo('2026-12-25', true, null)).toEqual({ geradoAte: '2026-12', fim: null })
  })
})

describe('reprogramar', () => {
  const hoje = '2026-12-25'
  const parado = fixo({ geradoAte: '2026-06', fim: '2026-06' })

  it.each([
    [null, []],
    [3, []],
  ])('fixo terminado que volta com %s vezes não lança os meses parados', (vezes, datas) => {
    const novo = reprogramar(parado, { dia: 10, vezes, vistoAte: '2026-06' }, hoje)
    expect(datasDevidas({ ...parado, ...novo }, hoje)).toEqual(datas)
    expect(datasDevidas({ ...parado, ...novo }, '2027-12-31')).toHaveLength(vezes ?? 12)
  })

  it('terminado que continua com zero vezes não muda', () => {
    expect(reprogramar(parado, { dia: 10, vezes: 0, vistoAte: '2026-06' }, hoje)).toEqual({
      geradoAte: '2026-06',
      fim: '2026-06',
    })
  })

  it('em andamento, muda só o fim', () => {
    const atual = fixo({ geradoAte: '2026-12', fim: '2027-04' })
    expect(reprogramar(atual, { dia: 10, vezes: 2, vistoAte: '2026-12' }, hoje)).toEqual({
      geradoAte: '2026-12',
      fim: '2027-02',
    })
  })

  it('outro aparelho lançou com a folha aberta: conta a partir do que a pessoa via', () => {
    const atual = fixo({ geradoAte: '2026-12', fim: null })
    expect(reprogramar(atual, { dia: 10, vezes: 2, vistoAte: '2026-11' }, hoje).fim).toBe('2027-01')
    expect(reprogramar(atual, { dia: 10, vezes: 1, vistoAte: '2026-10' }, hoje).fim).toBe('2026-12')
  })
})

describe('reativar', () => {
  it('pula o que venceu na pausa, mas mantém o que vence hoje ou depois', () => {
    const pausado = fixo({ geradoAte: '2026-08', ativa: false })
    expect(reativar(pausado, '2026-12-11').geradoAte).toBe('2026-12')
    expect(reativar(pausado, '2026-12-10').geradoAte).toBe('2026-11')
  })

  it('a pausa não consome parcelas', () => {
    const pausado = fixo({ geradoAte: '2026-08', fim: '2026-12', ativa: false })
    expect(reativar(pausado, '2026-12-11')).toEqual({ geradoAte: '2026-12', fim: '2027-04' })
  })

  it('nunca volta atrás, para não lançar duas vezes', () => {
    expect(reativar(fixo({ geradoAte: '2026-12' }), '2026-12-05').geradoAte).toBe('2026-12')
  })
})

describe('resumoDosFixos', () => {
  it('sobra é entrada menos fixos menos teto', () => {
    const lista = [
      fixo({ tipo: 'entrada', valorCentavos: 300000 }),
      fixo({ valorCentavos: 80000 }),
      fixo({ valorCentavos: 4050, fim: '2026-12' }),
      fixo({ valorCentavos: 99999, ativa: false }),
    ]
    expect(resumoDosFixos(lista, '2026-12', 100000)).toEqual({
      entradasCentavos: 300000,
      gastosCentavos: 84050,
      percentual: 28,
      sobraCentavos: 115950,
    })
    expect(resumoDosFixos(lista, '2027-01', 100000).gastosCentavos).toBe(80000)
  })
})

describe('andamentoDaMeta', () => {
  it('arredonda para cima o valor por mês', () => {
    expect(andamentoDaMeta({ alvoCentavos: 100000, prazo: '2027-03' }, 0, '2026-12')).toEqual({
      faltaCentavos: 100000,
      percentual: 0,
      porMesCentavos: 33334,
      situacao: 'andando',
    })
  })

  it('prazo no mês atual pede tudo agora; sem prazo não sugere valor', () => {
    const alvoCentavos = 100000
    expect(
      andamentoDaMeta({ alvoCentavos, prazo: '2026-12' }, 40000, '2026-12').porMesCentavos,
    ).toBe(60000)
    expect(
      andamentoDaMeta({ alvoCentavos, prazo: null }, 40000, '2026-12').porMesCentavos,
    ).toBeNull()
  })

  it('99,99% ainda não é 100%, e passar do alvo é completa', () => {
    const meta = { alvoCentavos: 100000, prazo: '2026-01' }
    expect(andamentoDaMeta(meta, 99999, '2026-12')).toMatchObject({
      percentual: 99,
      situacao: 'vencida',
    })
    expect(andamentoDaMeta(meta, 120000, '2026-12')).toMatchObject({
      percentual: 100,
      faltaCentavos: 0,
      situacao: 'completa',
    })
  })
})

it('mesesEntre atravessa o ano', () => {
  expect(mesesEntre('2026-12', '2027-03')).toBe(3)
  expect(mesesEntre('2027-03', '2026-12')).toBe(-3)
})

describe('proximosFixos', () => {
  const nomes = (hoje: string, dias: number, ...fixos: FixoBasico[]) =>
    proximosFixos(fixos, hoje, dias).map((f) => f.data)

  it('atravessa o mês e ordena por data', () => {
    const lancado = { geradoAte: '2026-12' }
    expect(
      nomes(
        '2026-12-28',
        7,
        fixo({ ...lancado, dia: 4 }),
        fixo({ dia: 30 }),
        fixo({ ...lancado, dia: 5 }),
      ),
    ).toEqual(['2026-12-30', '2027-01-04'])
  })

  it('não mostra entrada, pausado, terminado nem o que vence hoje', () => {
    expect(
      nomes(
        '2026-12-10',
        7,
        fixo({ tipo: 'entrada', dia: 12 }),
        fixo({ ativa: false, dia: 12 }),
        fixo({ geradoAte: '2026-11', fim: '2026-11', dia: 12 }),
        fixo({ dia: 10 }),
      ),
    ).toEqual([])
  })
})
