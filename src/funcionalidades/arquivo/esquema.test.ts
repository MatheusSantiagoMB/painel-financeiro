import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { type Esquemas, lerArquivo } from './esquema'

const simples = z.object({ id: z.string(), nome: z.string(), criadoEm: z.number() })
const esquemas: Esquemas = {
  contas: simples,
  categorias: simples,
  orcamentos: simples,
  recorrencias: simples,
  metas: simples,
  movimentos: simples,
  devedores: simples,
  dividas: simples,
  recebimentos: simples,
  guardados: simples,
  fotosMensais: simples,
  lancamentos: simples,
}
const arquivo = (documentos: unknown[], versao = 1) =>
  JSON.stringify({ formato: 'painel-financeiro', versao, documentos })
const conta = { colecao: 'contas', id: 'a', campos: { nome: 'Banco Azul', intruso: 1 } }

describe('lerArquivo', () => {
  it('devolve só os campos conhecidos, sem id nem horários', () => {
    const guardado = { colecao: 'movimentos', id: 'v', metaId: 'm', campos: { nome: 'x' } }
    expect(lerArquivo(arquivo([conta, guardado]), esquemas)).toEqual([
      { colecao: 'contas', id: 'a', campos: { nome: 'Banco Azul' } },
      { colecao: 'metas/m/movimentos', id: 'v', campos: { nome: 'x' } },
    ])
  })

  it('recusa o que não é do painel', () => {
    for (const texto of ['', 'data;valor', '{}', arquivo([]), arquivo([conta], 2)]) {
      expect(() => lerArquivo(texto, esquemas)).toThrow('não é de dados do painel')
    }
    // Um id com barra escolheria outro lugar do banco.
    expect(() => lerArquivo(arquivo([{ ...conta, id: 'a/b' }]), esquemas)).toThrow('painel')
  })

  it('um registro errado, repetido ou sem meta recusa o arquivo todo', () => {
    const errado = { ...conta, id: 'b', campos: {} }
    const semMeta = { colecao: 'movimentos', id: 'v', campos: { nome: 'x' } }
    for (const segundo of [errado, conta, semMeta]) {
      expect(() => lerArquivo(arquivo([conta, segundo]), esquemas)).toThrow('O registro 2')
    }
  })
})
