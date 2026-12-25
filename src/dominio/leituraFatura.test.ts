import { describe, expect, it } from 'vitest'
import {
  chavesDosItens,
  ehDoSantander,
  lerCsvDoC6,
  lerSantander,
  lerValorDoArquivo,
  vencimentoDoSantander,
  vencimentoNoNome,
} from './leituraFatura'

it.each([
  ['155.71', 15571],
  ['55,90', 5590],
  ['-6661.61', -666161],
  ['1.234,56', 123456],
  ['1234.5', 123450],
  ['R$ 10', 1000],
  ['0', 0],
  ['1.234', null],
  ['1,234.56', null],
  ['abc', null],
  ['', null],
])('lerValorDoArquivo(%s)', (texto, centavos) => {
  expect(lerValorDoArquivo(texto)).toBe(centavos)
})

const CSV = `Data de Compra;Nome no Cartão;Final do Cartão;Categoria;Descrição;Parcela;Valor (em US$);Cotação (em R$);Valor (em R$)
23/10/2026;PESSOA FICTICIA;1111;Vestuário;LOJA   DE ROUPA;2/3;0;0;58.62
05/12/2026;PESSOA FICTICIA;2222;Mercado;"MERCADO; CENTRAL";Única;0;0;169.63
06/12/2026;PESSOA FICTICIA;1111;Mercado;ESTORNO LOJA;Única;0;0;-45.00
07/12/2026;PESSOA FICTICIA;1111;-;"Inclusao de Pagamento    ";Única;0;0;-1200.00
08/12/2026;PESSOA FICTICIA;1111;-;Anuidade;1/12;0;0;0.00
31/02/2026;PESSOA FICTICIA;1111;-;DATA RUIM;Única;0;0;10.00
`

describe('CSV do C6', () => {
  const fatura = lerCsvDoC6(CSV)
  it('lê compra, parcela, cartão e estorno', () => {
    expect(fatura?.itens).toEqual([
      {
        data: '2026-10-23',
        descricao: 'LOJA DE ROUPA',
        valorCentavos: 5862,
        parcelaNumero: 2,
        parcelaTotal: 3,
        finalCartao: '1111',
      },
      {
        data: '2026-12-05',
        descricao: 'MERCADO; CENTRAL',
        valorCentavos: 16963,
        parcelaNumero: null,
        parcelaTotal: null,
        finalCartao: '2222',
      },
      expect.objectContaining({ descricao: 'ESTORNO LOJA', valorCentavos: -4500 }),
    ])
  })
  it('separa o pagamento e mostra a linha que não entendeu', () => {
    expect(fatura?.pagamentos).toEqual([
      { descricao: 'Inclusao de Pagamento', valorCentavos: -120000 },
    ])
    expect(fatura?.naoLidas).toEqual([expect.stringContaining('DATA RUIM')])
  })
  it('recusa outro arquivo', () => {
    expect(lerCsvDoC6('Data,Valor\n01/01/2026,10')).toBeNull()
  })
  it('acha o vencimento no nome do arquivo', () => {
    expect(vencimentoNoNome('Fatura_2026-12-10.csv')).toBe('2026-12-10')
    expect(vencimentoNoNome('fatura.csv')).toBeNull()
  })
})

describe('PDF do Santander', () => {
  const texto = {
    inteiras: [
      'Olá, esta é a fatura do seu cartão SANTANDER',
      'Total a Pagar Vencimento Limite',
      'R$ 1.330,71 10/01/2027 R$ 5.000,00',
      '(=) Saldo Desta Fatura 1.330,71',
    ],
    linhas: [
      'Beneficiário 01/02 texto da capa 99,99',
      'Detalhamento da Fatura',
      'PESSOA FICTICIA - 1234 XXXX XXXX 5678',
      'Pagamento e Demais Créditos',
      '05/12 PAGAMENTO DE FATURA-INTERNET -900,00',
      '20/12 ESTORNO LOJA -50,00',
      'Parcelamentos',
      '3 15/11 LOJA DE MOVEIS 02/10 1.200,00',
      '10/03 CURSO 10/10 100,00',
      'Despesas',
      'Compra Data Descrição Parcela R$ US$',
      '2 28/12 MERCADO CENTRAL 60,50',
      '02/01 SITE ESTRANGEIRO 19,50 3,50',
      'IOF DESPESA NO EXTERIOR 0,71',
      '03/01 LINHA SEM VALOR',
      'OUTRA PESSOA - 1234 XXXX XXXX 9999',
      '04/01 ANUIDADE DIFERENCIADA 0,00',
      'VALOR TOTAL 1.330,71 3,50',
    ],
  }
  const fatura = lerSantander(texto, '2027-01-10')

  it('reconhece a fatura, o vencimento e o total', () => {
    expect(ehDoSantander(texto)).toBe(true)
    expect(vencimentoDoSantander(texto)).toBe('2027-01-10')
    expect(fatura.totalCentavos).toBe(133071)
  })
  it('lê os itens com o ano certo, e a soma bate com o total', () => {
    expect(
      fatura.itens.map((i) => [i.data, i.descricao, i.valorCentavos, i.parcelaNumero]),
    ).toEqual([
      ['2026-12-20', 'ESTORNO LOJA', -5000, null],
      ['2026-11-15', 'LOJA DE MOVEIS', 120000, 2],
      ['2026-03-10', 'CURSO', 10000, 10],
      ['2026-12-28', 'MERCADO CENTRAL', 6050, null],
      ['2027-01-02', 'SITE ESTRANGEIRO', 1950, null],
      ['2027-01-02', 'IOF DESPESA NO EXTERIOR', 71, null],
    ])
    expect(fatura.itens.reduce((s, i) => s + i.valorCentavos, 0)).toBe(133071)
    expect(fatura.itens.every((i) => i.finalCartao === '5678')).toBe(true)
  })
  it('separa o pagamento e mostra o que não entendeu', () => {
    expect(fatura.pagamentos).toHaveLength(1)
    expect(fatura.naoLidas).toEqual(['03/01 LINHA SEM VALOR'])
  })
})

it('Santander: IOF usa o valor em reais, e nada que pareça cobrança some calado', () => {
  const linhas = [
    'IOF COMPRA EXTERIOR 0,71 0,13',
    '05/12 99 TECNOLOGIA 25,9',
    'JUROS DE MORA 12,34',
    'Juros do rotativo 0,00',
    '(+) Total de despesas no Brasil 100,00',
  ]
  const fatura = lerSantander({ linhas, inteiras: linhas }, '2026-12-10')
  expect(fatura.itens.map((i) => [i.descricao, i.valorCentavos])).toEqual([
    ['IOF COMPRA EXTERIOR', 71],
  ])
  expect(fatura.naoLidas).toEqual(['05/12 99 TECNOLOGIA 25,9', 'JUROS DE MORA 12,34'])
})

it('duas compras iguais no mesmo dia têm chaves diferentes, e a chave não muda entre leituras', () => {
  const cafe = {
    data: '2026-12-05',
    descricao: 'CAFE',
    valorCentavos: 800,
    parcelaNumero: null,
    parcelaTotal: null,
    finalCartao: null,
  }
  const chaves = chavesDosItens([cafe, cafe])
  expect(new Set(chaves).size).toBe(2)
  expect(chavesDosItens([cafe, cafe])).toEqual(chaves)
})
