import { describe, expect, it } from 'vitest'
import {
  anotadaDesde,
  chavesDasLinhas,
  ehPagamentoDaFatura,
  type LinhaEscolhida,
  type LinhaLida,
  lerCsvDoNubank,
  lerOfx,
  montarImportacao,
  situacaoDaLinha,
  sugerirCategoria,
  sugerirDeQuem,
} from './importacao'

const linha = (mudancas: Partial<LinhaLida> = {}): LinhaLida => ({
  data: '2026-12-13',
  descricao: 'Loja Exemplo',
  valorCentavos: -10001,
  parcelaNumero: null,
  parcelaTotal: null,
  fitid: null,
  ...mudancas,
})

describe('lerCsvDoNubank', () => {
  it('lê compra, parcela e estorno, e deixa o pagamento de fora', () => {
    const lido = lerCsvDoNubank(
      [
        'date,title,amount',
        '2026-12-22,Padaria Exemplo,"12,34"',
        '2026-12-13,Pg *Loja, filial - Parcela 1/10,"1.234,50"'.replace(
          'Loja, filial',
          '"Loja, f"',
        ),
        '2026-12-11,Estorno de Loja,-20.5',
        '2026-12-10,Pagamento recebido,"- 2.000,00"',
        '2026-12-32,Dia errado,10',
      ].join('\r\n'),
    )
    expect(lido?.linhas).toEqual([
      linha({ data: '2026-12-22', descricao: 'Padaria Exemplo', valorCentavos: -1234 }),
      linha({
        descricao: 'Pg *Loja, f',
        valorCentavos: -123450,
        parcelaNumero: 1,
        parcelaTotal: 10,
      }),
      linha({ data: '2026-12-11', descricao: 'Estorno de Loja', valorCentavos: 2050 }),
    ])
    expect(lido).toMatchObject({ pagamentos: 1, naoLidas: ['2026-12-32,Dia errado,10'] })
    expect(lerCsvDoNubank('Data;Valor\n1;2')).toBeNull()
  })
})

describe('lerOfx', () => {
  it('lê com etiquetas abertas ou fechadas', () => {
    const lido = lerOfx(`OFXHEADER:100
<OFX><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261213120000[-3:BRT]
<TRNAMT>-25.90
<FITID>abc
<MEMO>Pix &amp; compra
</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT</TRNTYPE><DTPOSTED>20261205</DTPOSTED><TRNAMT>1000,00</TRNAMT><FITID>d</FITID><NAME>Pagamento</NAME></STMTTRN>
<STMTTRN><DTPOSTED>x<TRNAMT>1.00</STMTTRN>
</BANKTRANLIST></OFX>`)
    expect(lido?.linhas).toEqual([
      linha({ descricao: 'Pix & compra', valorCentavos: -2590, fitid: 'abc' }),
      linha({ data: '2026-12-05', descricao: 'Pagamento', valorCentavos: 100000, fitid: 'd' }),
    ])
    expect(lido?.naoLidas).toHaveLength(1)
    expect(lerOfx('date,title,amount')).toBeNull()
  })
})

describe('chavesDasLinhas', () => {
  it('a parcela seguinte, na outra fatura, tem a mesma chave, mesmo com centavos diferentes', () => {
    const primeira = linha({ parcelaNumero: 1, parcelaTotal: 3 })
    const segunda = linha({
      data: '2027-01-13',
      valorCentavos: -10000,
      parcelaNumero: 2,
      parcelaTotal: 3,
    })
    expect(chavesDasLinhas([segunda], 'c', '2027-02')).toEqual(
      chavesDasLinhas([primeira], 'c', '2027-01'),
    )
  })

  it('linhas iguais são compras diferentes, e outra conta tem outra chave', () => {
    const chaves = chavesDasLinhas([linha(), linha()], 'c', '2027-01')
    expect(new Set(chaves).size).toBe(2)
    expect(chavesDasLinhas([linha()], 'd', '2027-01')[0]).not.toBe(chaves[0])
  })
})

const escolhida = (mudancas: Partial<LinhaEscolhida> = {}): LinhaEscolhida => ({
  id: 'x',
  linha: linha(),
  destino: { tipo: 'categoria', categoriaId: 'lazer' },
  deQuem: 'minha',
  devedorId: 'leo',
  ...mudancas,
})

describe('montarImportacao', () => {
  it('a parcela traz as que faltam, cada uma na sua fatura', () => {
    const documentos = montarImportacao(
      escolhida({ linha: linha({ parcelaNumero: 2, parcelaTotal: 3 }) }),
      'c',
      '2027-01',
    )
    expect(documentos.map((d) => [d.id, d.campos.data, d.campos.faturaMes])).toEqual([
      ['x_2', '2026-12-13', '2027-01'],
      ['x_3', '2027-01-13', '2027-02'],
    ])
  })

  it('a compra de outra pessoa vira só dívida, com as parcelas que faltam', () => {
    const documentos = montarImportacao(
      escolhida({ linha: linha({ parcelaNumero: 2, parcelaTotal: 3 }), deQuem: 'outra' }),
      'c',
      '2027-01',
    )
    expect(documentos).toEqual([
      {
        colecao: 'dividas',
        id: 'x',
        campos: {
          devedorId: 'leo',
          contaId: 'c',
          descricao: 'Loja Exemplo',
          valorCentavos: 10001,
          primeiroMes: '2027-01',
          vezes: 2,
          parcelaNumero: 2,
          parcelaTotal: 3,
        },
      },
    ])
  })

  it('na metade, as duas partes somam o total', () => {
    const valores = montarImportacao(escolhida({ deQuem: 'metade' }), 'c', '2027-01').map(
      (d) => d.campos.valorCentavos,
    )
    expect(valores).toEqual([5000, -5001])
  })

  it('estorno é sempre de quem tem o cartão', () => {
    const [documento, ...resto] = montarImportacao(
      escolhida({ linha: linha({ valorCentavos: 500 }), deQuem: 'outra' }),
      'c',
      '2027-01',
    )
    expect(resto).toEqual([])
    expect(documento?.campos).toMatchObject({ tipo: 'entrada', valorCentavos: 500 })
  })

  it('a transferência grava as duas pontas', () => {
    // A fatura era dividida: só a parte do dono é transferida.
    const destino = {
      tipo: 'transferencia' as const,
      contaId: 'cartao',
      faturaMes: '2027-01',
      valorCentavos: -4000,
    }
    const [a, b] = montarImportacao(escolhida({ destino }), 'c', null)
    expect([a?.id, b?.id]).toEqual(['x_origem', 'x_destino'])
    expect(a?.campos).toMatchObject({ contaId: 'c', valorCentavos: -4000, faturaMes: null })
    expect(b?.campos).toMatchObject({
      contaId: 'cartao',
      valorCentavos: 4000,
      faturaMes: '2027-01',
      transferenciaId: 'x',
    })
  })
})

describe('o que não é gasto nem renda', () => {
  it('quem devia e pagou vira recebimento', () => {
    const destino = { tipo: 'recebimento' as const, devedorId: 'leo' }
    const recebida = escolhida({ linha: linha({ valorCentavos: 6000 }), destino })
    expect(montarImportacao(recebida, 'c', null)).toEqual([
      {
        colecao: 'recebimentos',
        id: 'x',
        campos: { devedorId: 'leo', valorCentavos: 6000, data: '2026-12-13' },
      },
    ])
  })

  it('no cartão, o pagamento é diferente do estorno', () => {
    const de = (descricao: string, valorCentavos = 500) =>
      ehPagamentoDaFatura(linha({ descricao, valorCentavos }))
    expect(de('Pagamento recebido')).toBe(true)
    expect(de('Estorno de Loja')).toBe(false)
    expect(de('Pagamento de boleto', -500)).toBe(false)
  })
})

describe('fatura antiga que chega depois da nova', () => {
  const divida = {
    id: 'x',
    contaId: 'c',
    devedorId: 'leo',
    valorCentavos: 10001,
    primeiroMes: '2027-02',
    vezes: 2,
  }
  const primeira = escolhida({ linha: linha({ parcelaNumero: 1, parcelaTotal: 3 }) })

  it('entra só a parcela que faltava', () => {
    const noApp = { lancamentos: [], dividas: [divida] }
    expect(situacaoDaLinha(primeira, noApp, 'c', '2027-01')).toBe('nova')
    expect(situacaoDaLinha(primeira, noApp, 'c', '2027-02')).toBe('existe')
    const desde = anotadaDesde('x', [divida], '2027-01')
    expect(desde).toBe('2027-02')
    const novos = montarImportacao(
      { ...primeira, deQuem: 'outra', anotadaDesde: desde },
      'c',
      '2027-01',
    )
    expect(novos.map((d) => [d.id, d.campos.primeiroMes, d.campos.vezes])).toEqual([
      ['x_1', '2027-01', 1],
    ])
    const depois = {
      lancamentos: [],
      dividas: [divida, { ...divida, id: 'x_1', primeiroMes: '2027-01', vezes: 1 }],
    }
    expect(situacaoDaLinha(primeira, depois, 'c', '2027-01')).toBe('existe')
  })
})

describe('sugerirDeQuem', () => {
  const divida = {
    id: 'd',
    contaId: 'c',
    devedorId: 'leo',
    descricao: 'Loja Exemplo',
    valorCentavos: 5000,
    primeiroMes: '2026-12',
    vezes: 1,
  }
  const de = (minhas: number[], primeiroMes = '2026-12') =>
    sugerirDeQuem(
      linha(),
      minhas.map((valorCentavos) => ({ descricao: 'Loja Exemplo', valorCentavos })),
      [{ ...divida, primeiroMes }],
      '2027-01',
    ).deQuem

  it('repete a pessoa, a metade ou nada', () => {
    expect(de([])).toBe('outra')
    expect(de([-5001])).toBe('metade')
    expect(de([-9000])).toBe('minha')
    expect(de([], '2026-10')).toBe('minha')
  })
})

describe('situacaoDaLinha', () => {
  const l = {
    id: 'y',
    data: '2026-12-10',
    valorCentavos: -10001,
    contaId: 'c',
    origem: 'manual',
    tipo: 'saida',
  }
  const divida = { id: 'x', contaId: 'c', valorCentavos: 1, primeiroMes: '2027-01', vezes: 1 }
  const ver = (mudancas: Partial<typeof l>, dividas: (typeof divida)[] = []) =>
    situacaoDaLinha(escolhida(), { lancamentos: [{ ...l, ...mudancas }], dividas }, 'c', '2027-01')

  it('reconhece o que já entrou e o que parece repetido', () => {
    expect(ver({ id: 'x' })).toBe('existe')
    expect(ver({ id: 'x_origem' })).toBe('existe')
    expect(ver({ valorCentavos: 1 }, [divida])).toBe('existe')
    expect(ver({})).toBe('parecida')
    expect(ver({ data: '2026-12-09' })).toBe('nova')
    expect(ver({ data: '2026-12-05', origem: 'recorrencia' })).toBe('parecida')
    expect(ver({ origem: 'importacao' })).toBe('nova')
    expect(ver({ origem: 'importacao', contaId: 'outra' })).toBe('parecida')
  })

  it('a transferência que veio do extrato da outra conta não entra de novo', () => {
    expect(ver({ origem: 'importacao', tipo: 'transferencia' })).toBe('parecida')
  })

  it('a compra anotada à mão em A receber, inteira ou metade, parece repetida', () => {
    const aMao = (valorCentavos: number, primeiroMes = '2027-01') =>
      situacaoDaLinha(
        escolhida(),
        {
          lancamentos: [],
          dividas: [
            { id: 'z', contaId: null as string | null, valorCentavos, primeiroMes, vezes: 1 },
          ],
        },
        'c',
        '2027-01',
      )
    expect(aMao(10001)).toBe('parecida')
    expect(aMao(5000)).toBe('parecida')
    expect(aMao(777)).toBe('nova')
    expect(aMao(10001, '2026-12')).toBe('nova')
  })

  it('o recebimento e a parte do pagamento já registrados parecem repetidos', () => {
    // Era de outra pessoa e voltou para mim: o id mudou, a fatura não.
    const trocada = { ...l, id: 'x_2027-01', origem: 'manual', data: '2026-11-06' }
    const noApp = { lancamentos: [{ ...trocada, faturaMes: '2027-01' }] }
    expect(situacaoDaLinha(escolhida(), noApp, 'c', '2027-01')).toBe('existe')
    expect(situacaoDaLinha(escolhida(), noApp, 'c', '2027-02')).toBe('nova')
    const recebida = escolhida({ linha: linha({ valorCentavos: 6000 }) })
    const recebimentos = [{ id: 'r', data: '2026-12-12', valorCentavos: 6000 }]
    expect(situacaoDaLinha(recebida, { lancamentos: [], recebimentos }, 'c', null)).toBe('parecida')
    const pago = { ...l, tipo: 'transferencia', valorCentavos: -4000 }
    const paga = { ...escolhida(), parteCentavos: -4000 }
    expect(situacaoDaLinha(paga, { lancamentos: [pago] }, 'c', null)).toBe('parecida')
  })
})

describe('sugerirCategoria', () => {
  const categorias = ['compras', 'comer-fora', 'lazer', 'mercado'].map((id) => ({
    id,
    nome: id,
    tipo: 'saida' as const,
  }))
  const de = (descricao: string) => sugerirCategoria(linha({ descricao }), [], categorias)

  it('repete a última escolha e, sem ela, arrisca pelo nome', () => {
    const historico = [{ descricao: 'LOJA EXEMPLO', categoriaId: 'lazer' }]
    expect(sugerirCategoria(linha(), historico, categorias)).toBe('lazer')
    const estorno = linha({ descricao: 'Estorno de Loja Exemplo', valorCentavos: 100 })
    expect(sugerirCategoria(estorno, historico, categorias)).toBe('lazer')
    expect(de('Ifood Exemplo')).toBe('comer-fora')
    expect(de('Mercado Livre')).toBe('compras')
    expect(de('Mercado do bairro')).toBe('mercado')
    // A categoria do palpite não existe mais.
    expect(de('Uber')).toBe('')
    expect(de('Loja Exemplo')).toBe('')
  })
})
