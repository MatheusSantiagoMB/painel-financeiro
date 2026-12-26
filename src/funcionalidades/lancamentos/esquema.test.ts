import { describe, expect, it } from 'vitest'
import {
  type CamposFormulario,
  criarFormulario,
  esquemaFiltros,
  esquemaLancamento,
} from './esquema'

const HOJE = '2026-12-25'
const formulario = criarFormulario(HOJE, (id) => (id === 'mercado' ? 'Mercado' : undefined))
const campos = (mudancas: Partial<CamposFormulario> = {}): CamposFormulario => ({
  tipo: 'saida',
  valor: '25,90',
  descricao: '',
  data: HOJE,
  contaId: 'corrente',
  contaDestinoId: '',
  categoriaId: 'mercado',
  oculto: false,
  vezes: '1',
  ...mudancas,
})
const erros = (mudancas: Partial<CamposFormulario>) =>
  formulario.safeParse(campos(mudancas)).error?.issues.map((i) => i.path[0])

describe('formulário de lançamento', () => {
  it('usa a categoria quando a descrição fica em branco', () => {
    expect(formulario.parse(campos()).dados).toMatchObject({
      valorCentavos: 2590,
      descricao: 'Mercado',
    })
    expect(formulario.parse(campos({ descricao: ' Feira ' })).dados.descricao).toBe('Feira')
  })

  it.each([
    [{ valor: '' }, 'valor'],
    [{ valor: '10.5' }, 'valor'],
    [{ valor: '0,00' }, 'valor'],
    [{ categoriaId: '' }, 'categoriaId'],
    [{ contaId: '' }, 'contaId'],
    [{ data: '' }, 'data'],
    [{ data: '1999-12-31' }, 'data'],
    [{ data: '2027-12-26' }, 'data'],
    [{ descricao: 'x'.repeat(141) }, 'descricao'],
    [{ vezes: '0' }, 'vezes'],
    [{ vezes: '49' }, 'vezes'],
    [{ tipo: 'transferencia' as const }, 'contaDestinoId'],
    [{ tipo: 'transferencia' as const, contaDestinoId: 'corrente' }, 'contaDestinoId'],
  ])('recusa %o', (mudancas, campo) => {
    expect(erros(mudancas)).toEqual([campo])
  })

  it('aceita exatamente um ano à frente e o ano 2000', () => {
    expect(erros({ data: '2027-12-25' })).toBeUndefined()
    expect(erros({ data: '2000-01-01' })).toBeUndefined()
  })

  it('transferência não pede categoria', () => {
    const { dados } = formulario.parse(
      campos({ tipo: 'transferencia', categoriaId: '', contaDestinoId: 'poupanca' }),
    )
    expect(dados).toEqual({
      tipo: 'transferencia',
      valorCentavos: 2590,
      data: HOJE,
      descricao: 'Transferência',
      contaId: 'corrente',
      contaDestinoId: 'poupanca',
    })
  })
})

it('filtro inválido na URL é ignorado, sem derrubar os outros', () => {
  expect(esquemaFiltros.parse({ mes: '2026-13', tipo: 'saida', conta: 3 })).toEqual({
    mes: undefined,
    tipo: 'saida',
    conta: undefined,
  })
})

it('lançamento do banco com sinal trocado vira erro', () => {
  const documento = {
    id: 'x',
    tipo: 'saida',
    valorCentavos: -2590,
    data: HOJE,
    mes: '2026-12',
    descricao: 'Mercado',
    contaId: 'corrente',
    categoriaId: 'mercado',
    faturaMes: null,
    parcelamentoId: null,
    parcelaNumero: null,
    parcelaTotal: null,
    recorrenciaId: null,
    transferenciaId: null,
    origem: 'manual',
    ocultoNasAnalises: false,
    criadoEm: 1,
    atualizadoEm: 1,
  }
  expect(esquemaLancamento.safeParse(documento).success).toBe(true)
  expect(esquemaLancamento.safeParse({ ...documento, valorCentavos: 2590 }).success).toBe(false)
  expect(esquemaLancamento.safeParse({ ...documento, mes: '2026-11' }).success).toBe(false)
})
