import { describe, expect, it } from 'vitest'
import { type Documento, juntar } from './arquivo'

const doc = (colecao: string, id: string, campos: Record<string, unknown> = {}): Documento => ({
  colecao,
  id,
  campos,
})
const ARQUIVO = [
  doc('contas', 'azul', { nome: 'Banco Azul' }),
  doc('categorias', 'lazer', { nome: 'Lazer' }),
  doc('orcamentos', '2026-12', { categoriasFora: ['lazer'] }),
  doc('lancamentos', 'l1', { contaId: 'azul', categoriaId: 'lazer', descricao: 'Cinema' }),
  doc('recorrencias', 'f1', { descricao: 'Internet', contaId: 'azul', categoriaId: 'lazer' }),
  doc('metas', 'm1', { nome: 'Viagem' }),
  doc('metas/m1/movimentos', 'v1', { valorCentavos: 100 }),
  doc('devedores', 'd1', { nome: 'Leo' }),
  doc('dividas', 'c1', { devedorId: 'd1', descricao: 'Passagem' }),
]

describe('juntar', () => {
  it('em conta vazia, entra tudo como veio', () => {
    expect(juntar(ARQUIVO, [])).toEqual({ novos: ARQUIVO, mantidos: 0, soltos: 0 })
  })

  it('o mesmo arquivo duas vezes não traz nada novo', () => {
    const existentes = ARQUIVO.map(({ colecao, id }) => ({ colecao, id, nome: null }))
    expect(juntar(ARQUIVO, existentes)).toEqual({ novos: [], mantidos: 9, soltos: 0 })
  })

  it('usa a conta e a categoria que a pessoa já criou com o mesmo nome', () => {
    const { novos, mantidos } = juntar(ARQUIVO, [
      { colecao: 'contas', id: 'x1', nome: 'banco azul ' },
      { colecao: 'categorias', id: 'x2', nome: 'LAZER' },
    ])
    expect(mantidos).toBe(2)
    expect(novos.find((d) => d.id === 'l1')?.campos).toMatchObject({
      contaId: 'x1',
      categoriaId: 'x2',
    })
    expect(novos.find((d) => d.id === '2026-12')?.campos.categoriasFora).toEqual(['x2'])
  })

  it('não repete fixo, nem soma de novo o que é de uma meta ou pessoa que já existe', () => {
    const { novos } = juntar(ARQUIVO, [
      { colecao: 'recorrencias', id: 'x', nome: 'internet' },
      { colecao: 'metas', id: 'x', nome: 'Viagem' },
      { colecao: 'devedores', id: 'x', nome: 'Léo' },
    ])
    expect(novos.map((d) => d.id)).toEqual(['azul', 'lazer', '2026-12', 'l1'])
  })

  it('conta o que aponta para algo que não existe', () => {
    const { soltos } = juntar(
      [
        doc('lancamentos', 'l1', { contaId: 'sumiu', categoriaId: null }),
        doc('metas/sumiu/movimentos', 'v1'),
        doc('dividas', 'c1', { devedorId: 'sumiu' }),
      ],
      [],
    )
    expect(soltos).toBe(3)
  })
})
