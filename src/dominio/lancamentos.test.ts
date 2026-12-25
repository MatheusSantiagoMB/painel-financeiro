import { describe, expect, it } from 'vitest'
import {
  type CategoriaBasica,
  calcularTotais,
  filtrarLancamentos,
  grupoDoLancamento,
  juntarTransferencias,
  type LancamentoBasico,
  montarLancamentos,
  separarPrevistos,
} from './lancamentos'

const categorias: CategoriaBasica[] = [
  { id: 'mercado', nome: 'Mercado', tipo: 'saida' },
  { id: 'saude', nome: 'Saúde', tipo: 'saida' },
  { id: 'salario', nome: 'Salário', tipo: 'entrada' },
]

let numero = 0
const lancamento = (mudancas: Partial<LancamentoBasico>): LancamentoBasico => {
  numero += 1
  return {
    id: `l${numero}`,
    tipo: 'saida',
    valorCentavos: -1000,
    data: '2026-12-10',
    descricao: 'Compra',
    contaId: 'corrente',
    categoriaId: 'mercado',
    transferenciaId: null,
    ocultoNasAnalises: false,
    ...mudancas,
  }
}

// Um mês pequeno, com tudo o que costuma dar errado.
const salario = lancamento({
  tipo: 'entrada',
  valorCentavos: 300000,
  categoriaId: 'salario',
  descricao: 'Salário',
})
const mercado = lancamento({ valorCentavos: -25990, descricao: 'Feira de sábado' })
const estorno = lancamento({ tipo: 'entrada', valorCentavos: 5990, descricao: 'Devolução' })
const oculto = lancamento({ valorCentavos: -100000, ocultoNasAnalises: true })
const farmacia = lancamento({
  valorCentavos: -1,
  categoriaId: 'saude',
  descricao: 'Remédio',
  data: '2026-12-31',
})
const origem = lancamento({
  tipo: 'transferencia',
  valorCentavos: -50000,
  categoriaId: null,
  transferenciaId: 't1',
})
const destino = lancamento({ ...origem, id: 'destino', valorCentavos: 50000, contaId: 'poupanca' })
const mes = [salario, mercado, estorno, oculto, farmacia, origem, destino]

describe('calcularTotais', () => {
  it('ignora transferência e oculto, e abate o estorno do gasto', () => {
    expect(calcularTotais(mes, categorias)).toEqual({
      entradasCentavos: 300000,
      gastosCentavos: 20001, // 259,90 − 59,90 + 0,01
      resultadoCentavos: 279999,
    })
  })

  it('entrada sem categoria é entrada', () => {
    const avulsa = lancamento({ tipo: 'entrada', valorCentavos: 700, categoriaId: null })
    expect(calcularTotais([avulsa], categorias).entradasCentavos).toBe(700)
  })

  it('sem lançamentos, tudo é zero', () => {
    expect(calcularTotais([], categorias)).toEqual({
      entradasCentavos: 0,
      gastosCentavos: 0,
      resultadoCentavos: 0,
    })
  })
})

describe('separarPrevistos', () => {
  it('hoje já conta como realizado', () => {
    expect(separarPrevistos([farmacia], '2026-12-31').realizados).toEqual([farmacia])
    expect(separarPrevistos([farmacia], '2026-12-30').previstos).toEqual([farmacia])
  })
})

describe('filtrarLancamentos', () => {
  const ids = (filtros: Parameters<typeof filtrarLancamentos>[1]) =>
    filtrarLancamentos(mes, filtros, categorias).map((l) => l.id)

  it('busca sem acento e sem maiúscula, na descrição e na categoria', () => {
    expect(ids({ busca: ' SABADO ' })).toEqual([mercado.id])
    expect(ids({ busca: 'saude' })).toEqual([farmacia.id])
  })
  it('combina os filtros', () => {
    expect(ids({ conta: 'poupanca' })).toEqual([destino.id])
    expect(ids({ tipo: 'saida', categoria: 'mercado' })).toEqual([
      mercado.id,
      estorno.id,
      oculto.id,
    ])
    expect(ids({ tipo: 'entrada', busca: 'feira' })).toEqual([])
  })
  it('o total de gastos é o mesmo com ou sem o filtro de gastos', () => {
    const gastos = filtrarLancamentos(mes, { tipo: 'saida' }, categorias)
    const entradas = filtrarLancamentos(mes, { tipo: 'entrada' }, categorias)
    expect(calcularTotais(gastos, categorias).gastosCentavos).toBe(20001)
    expect(calcularTotais(entradas, categorias).gastosCentavos).toBe(0)
  })
  it('sem filtro, devolve tudo', () => {
    expect(ids({})).toHaveLength(mes.length)
  })
})

describe('transferência na lista', () => {
  it('mostra uma linha quando as duas pontas estão à vista', () => {
    expect(juntarTransferencias([origem, destino])).toEqual([origem])
  })
  it('mostra a ponta de destino quando só ela passou no filtro', () => {
    expect(juntarTransferencias([destino])).toEqual([destino])
  })
  it('acha as duas pontas para editar ou excluir', () => {
    expect(grupoDoLancamento(destino, mes)).toEqual([origem, destino])
    expect(grupoDoLancamento(salario, mes)).toEqual([salario])
  })
})

describe('montarLancamentos', () => {
  const base = {
    valorCentavos: 2590,
    data: '2026-12-25',
    descricao: 'Teste',
    contaId: 'corrente',
  }

  it('saída fica negativa e entrada, positiva', () => {
    const simples = { ...base, categoriaId: 'mercado', ocultoNasAnalises: false }
    const saida = montarLancamentos('a', { ...simples, tipo: 'saida' })
    const entrada = montarLancamentos('a', { ...simples, tipo: 'entrada' })
    expect(saida).toHaveLength(1)
    expect(saida[0]).toMatchObject({ id: 'a', campos: { valorCentavos: -2590, mes: '2026-12' } })
    expect(entrada[0]?.campos.valorCentavos).toBe(2590)
  })

  it('transferência vira duas pontas que somam zero', () => {
    const pontas = montarLancamentos('t', {
      ...base,
      tipo: 'transferencia',
      contaDestinoId: 'poupanca',
    })
    expect(pontas.map((p) => [p.id, p.campos.contaId, p.campos.valorCentavos])).toEqual([
      ['t_origem', 'corrente', -2590],
      ['t_destino', 'poupanca', 2590],
    ])
    expect(pontas.every((p) => p.campos.transferenciaId === 't')).toBe(true)
  })

  it('recusa valor zero, negativo ou quebrado, e transferência para a mesma conta', () => {
    const transferir = (valorCentavos: number, contaDestinoId: string) => () =>
      montarLancamentos('t', { ...base, tipo: 'transferencia', valorCentavos, contaDestinoId })
    expect(transferir(0, 'poupanca')).toThrow(RangeError)
    expect(transferir(-1, 'poupanca')).toThrow(RangeError)
    expect(transferir(0.5, 'poupanca')).toThrow(RangeError)
    expect(transferir(100, 'corrente')).toThrow(RangeError)
  })
})
