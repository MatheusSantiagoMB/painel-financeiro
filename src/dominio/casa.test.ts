import { describe, expect, it } from 'vitest'
import {
  alternarPessoa,
  calcularPartes,
  despesaDoLancamento,
  destinoDaCasa,
  dividirItem,
  idDaDespesaNoPainel,
  idDoLancamentoDaCasa,
  lancamentoDaCasa,
  partesDaDespesa,
  quantoFalta,
  sugerirDivisoes,
  totalDosItens,
} from './casa'

const TODOS = ['ana', 'bia', 'caio']
const item = (valorCentavos: number, divisao: string[] | null, ordem = 0) => ({
  valorCentavos,
  divisao,
  ordem,
})

describe('dividirItem', () => {
  it('R$ 100,00 por três: a sobra vai para a primeira', () => {
    expect(dividirItem(item(10000, TODOS))).toEqual({ ana: 3334, bia: 3333, caio: 3333 })
  })
  it('a sobra roda entre as pessoas de um item para o outro', () => {
    expect(dividirItem(item(10000, TODOS, 1))).toEqual({ ana: 3333, bia: 3333, caio: 3334 })
    expect(dividirItem(item(10000, TODOS, 2))).toEqual({ ana: 3333, bia: 3334, caio: 3333 })
  })
  it('estorno divide do mesmo jeito, negativo', () => {
    expect(dividirItem(item(-10001, TODOS))).toEqual({ ana: -3334, bia: -3334, caio: -3333 })
  })
  it('sem divisão, ninguém deve nada', () => {
    expect(dividirItem(item(500, null))).toEqual({})
  })
  it('recusa valor quebrado', () => {
    expect(() => dividirItem(item(10.5, TODOS))).toThrow(RangeError)
  })
})

describe('calcularPartes', () => {
  it('bate com a conta feita à mão', () => {
    const itens = [
      item(9000, TODOS, 0), // 30 + 30 + 30
      item(4550, ['ana'], 1),
      item(1001, ['bia', 'caio'], 2), // 5,01 + 5,00
      item(-2000, ['ana'], 3),
    ]
    expect(calcularPartes(itens, TODOS)).toEqual({ ana: 5550, bia: 3501, caio: 3500 })
  })
  it('a soma das partes é sempre o total da fatura', () => {
    const divisoes = [TODOS, ['ana'], ['bia', 'caio'], ['ana', 'caio']]
    for (let semente = 1; semente <= 50; semente++) {
      const itens = Array.from({ length: 80 }, (_, i) =>
        item(((semente * 7919 * (i + 1)) % 99991) - 9000, divisoes[(i * semente) % 4] ?? TODOS, i),
      )
      const soma = Object.values(calcularPartes(itens, TODOS)).reduce((a, b) => a + b, 0)
      expect(soma).toBe(totalDosItens(itens))
    }
  })
  it('quem não gastou aparece com zero', () => {
    expect(calcularPartes([], TODOS)).toEqual({ ana: 0, bia: 0, caio: 0 })
  })
})

it.each([
  ['sem divisão, fica só da pessoa', null, 'bia', ['bia']],
  ['de todos, passa a ser só da pessoa', TODOS, 'bia', ['bia']],
  ['de uma, inclui a segunda', ['ana'], 'bia', ['ana', 'bia']],
  ['tira uma das duas', ['ana', 'bia'], 'ana', ['bia']],
  ['tirar a última deixa sem divisão', ['ana'], 'ana', null],
])('alternarPessoa: %s', (_nome, antes, toque, depois) => {
  expect(alternarPessoa(antes, toque, TODOS)).toEqual(depois)
})

describe('sugerirDivisoes', () => {
  const compra = (descricao: string, parcela?: [number, number], valorCentavos = 5000) => ({
    descricao,
    valorCentavos,
    parcelaNumero: parcela?.[0] ?? null,
    parcelaTotal: parcela?.[1] ?? null,
  })

  it('repete a escolha da mesma loja, sem ligar para acento e espaços', () => {
    const antes = [{ ...compra('PADARIA  SÃO JOSÉ'), divisao: TODOS }]
    expect(sugerirDivisoes([compra('Padaria Sao Jose', undefined, 990)], antes, TODOS)).toEqual([
      TODOS,
    ])
  })
  it('loja dividida de jeitos diferentes não recebe sugestão', () => {
    const antes = [
      { ...compra('MERCADOLIVRE'), divisao: ['ana'] },
      { ...compra('MERCADOLIVRE'), divisao: TODOS },
    ]
    expect(sugerirDivisoes([compra('MERCADOLIVRE')], antes, TODOS)).toEqual([null])
  })
  it('a parcela segue a parcela anterior, mesmo em loja com divisões diferentes', () => {
    const antes = [
      { ...compra('MERCADOLIVRE', [2, 5], 3334), divisao: ['bia'] },
      { ...compra('MERCADOLIVRE', [2, 5], 9000), divisao: ['ana'] },
    ]
    expect(sugerirDivisoes([compra('MERCADOLIVRE', [3, 5], 3333)], antes, TODOS)).toEqual([['bia']])
  })
  it('ignora divisão com quem saiu da casa e item sem divisão', () => {
    const antes = [
      { ...compra('Loja'), divisao: ['antigo'] },
      { ...compra('Outra'), divisao: null },
    ]
    expect(sugerirDivisoes([compra('Loja'), compra('Outra')], antes, TODOS)).toEqual([null, null])
  })
})

it('quantoFalta: quem paga a fatura não deve; correção depois do pagamento aparece', () => {
  const fatura = {
    partes: { ana: 5000, bia: 3000, caio: 2000 },
    recebidos: { bia: 3000, caio: 1500 },
    quemPagaId: 'ana',
  }
  expect(TODOS.map((p) => quantoFalta(p, fatura))).toEqual([0, 0, 500])
  expect(quantoFalta('bia', { ...fatura, partes: null })).toBe(0)
})

describe('lancamentoDaCasa', () => {
  const fatura = { descricao: 'Minha parte: fatura C6', data: '2026-12-10' }
  const destino = { contaId: 'conta', categoriaId: 'moradia' }
  it('vira gasto na data do vencimento', () => {
    expect(lancamentoDaCasa(3334, fatura, destino)).toMatchObject({
      tipo: 'saida',
      valorCentavos: 3334,
      data: '2026-12-10',
      contaId: 'conta',
      categoriaId: 'moradia',
    })
  })
  it('zero não gera lançamento e crédito vira estorno', () => {
    expect(lancamentoDaCasa(0, fatura, destino)).toBeNull()
    expect(lancamentoDaCasa(-100, fatura, destino)).toMatchObject({
      tipo: 'entrada',
      valorCentavos: 100,
    })
  })
})

describe('despesa da casa', () => {
  it('divide sem perder centavo e a sobra muda de pessoa com o dia', () => {
    const de = (dia: string) =>
      partesDaDespesa({ valorCentavos: 10000, divisao: TODOS, data: `2026-12-${dia}` })
    expect(de('03')).toEqual({ ana: 3334, bia: 3333, caio: 3333 })
    expect(de('04')).toEqual({ ana: 3333, bia: 3333, caio: 3334 })
    expect(partesDaDespesa({ valorCentavos: 15000, divisao: ['bia'], data: '2026-12-04' })).toEqual(
      {
        bia: 15000,
      },
    )
  })

  it('reconhece no painel o que veio de uma despesa, e não de uma fatura', () => {
    expect(despesaDoLancamento(idDaDespesaNoPainel('abc', 'casa'), 'casa')).toBe('abc')
    expect(despesaDoLancamento(idDoLancamentoDaCasa('c6_2026-12', 'casa'), 'casa')).toBeNull()
  })
  it('uma casa não reconhece como sua a despesa de outra, e os ids não se repetem', () => {
    expect(idDaDespesaNoPainel('abc', 'casa')).toBe('casa_d_abc')
    expect(idDoLancamentoDaCasa('c6_2026-12', 'casa')).toBe('casa_c6_2026-12')
    const daOutra = idDaDespesaNoPainel('abc', 'u1')
    expect(despesaDoLancamento(daOutra, 'u1')).toBe('abc')
    expect(despesaDoLancamento(daOutra, 'casa')).toBeNull()
    expect(despesaDoLancamento(idDaDespesaNoPainel('abc', 'casa'), 'u1')).toBeNull()
    expect(idDoLancamentoDaCasa('c6_2026-12', 'u1')).not.toBe('casa_c6_2026-12')
    expect(despesaDoLancamento(idDoLancamentoDaCasa('c6_2026-12', 'u1'), 'u1')).toBeNull()
  })

  it('entra na primeira conta que não é cartão, sem perguntar', () => {
    const contas = [
      { id: 'roxo', tipo: 'cartao', arquivada: false },
      { id: 'velha', tipo: 'corrente', arquivada: true },
      { id: 'azul', tipo: 'corrente', arquivada: false },
    ]
    const categorias = [
      { id: 'salario', tipo: 'entrada', arquivada: false },
      { id: 'mercado', tipo: 'saida', arquivada: false },
      { id: 'moradia', tipo: 'saida', arquivada: false },
    ]
    expect(destinoDaCasa(null, contas, categorias)).toEqual({
      contaId: 'azul',
      categoriaId: 'moradia',
    })
    const escolhido = { contaId: 'velha', categoriaId: 'mercado' }
    expect(destinoDaCasa(escolhido, contas, categorias)).toEqual(escolhido)
    expect(destinoDaCasa(null, contas.slice(0, 2), categorias)).toBeNull()
  })
})
