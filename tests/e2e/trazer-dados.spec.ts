import { expect, type Page, test } from '@playwright/test'
import { criarPrimeiraConta, entrar, irPara, limparBanco, vigiarErros } from './apoio.ts'

test.beforeEach(limparBanco)

const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const lancamento = {
  tipo: 'saida',
  valorCentavos: -4000,
  data: hoje,
  mes: hoje.slice(0, 7),
  descricao: 'Cinema fictício',
  contaId: 'azul',
  categoriaId: 'lazer',
  faturaMes: null,
  parcelamentoId: null,
  parcelaNumero: null,
  parcelaTotal: null,
  recorrenciaId: null,
  transferenciaId: null,
  origem: 'importacao',
  ocultoNasAnalises: false,
}
const conta = {
  nome: 'Banco Azul',
  tipo: 'corrente',
  moeda: 'BRL',
  saldoInicialCentavos: 10000,
  limiteCentavos: null,
  diaFechamento: null,
  diaVencimento: null,
  arquivada: false,
}
const DOCUMENTOS = [
  { colecao: 'contas', id: 'azul', campos: conta },
  {
    colecao: 'categorias',
    id: 'lazer',
    campos: { nome: 'Lazer', tipo: 'saida', icone: 'lazer', cor: 'roxo', arquivada: false },
  },
  { colecao: 'lancamentos', id: 'l1', campos: lancamento },
  { colecao: 'metas', id: 'm1', campos: { nome: 'Viagem', alvoCentavos: 100000, prazo: null } },
  {
    colecao: 'movimentos',
    id: 'v1',
    metaId: 'm1',
    campos: { valorCentavos: 25000, data: hoje },
  },
  { colecao: 'devedores', id: 'd1', campos: { nome: 'Leo' } },
  {
    colecao: 'dividas',
    id: 'c1',
    campos: {
      devedorId: 'd1',
      descricao: 'Passagem',
      valorCentavos: 7000,
      primeiroMes: hoje.slice(0, 7),
      vezes: 1,
    },
  },
]

async function escolher(page: Page, documentos: unknown[]) {
  await page.getByLabel('Arquivo de dados').setInputFiles({
    name: 'dados.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ formato: 'painel-financeiro', versao: 1, documentos })),
  })
}

test('trazer dados na primeira vez: confere, entra tudo, e repetir não duplica', async ({
  page,
}) => {
  const erros = vigiarErros(page)
  await entrar(page)
  await page.getByRole('link', { name: 'Trazer dados de um arquivo' }).click()

  await escolher(page, [{ ...DOCUMENTOS[2], campos: { ...lancamento, valorCentavos: 40.5 } }])
  await expect(page.getByRole('alert')).toContainText('O registro 1 do arquivo (lancamentos)')
  await escolher(page, [DOCUMENTOS[2]])
  await expect(page.getByRole('alert')).toContainText('O arquivo está incompleto')
  await expect(page.getByRole('button', { name: 'Trazer para o app' })).toBeHidden()

  await escolher(page, DOCUMENTOS)
  await expect(page.getByRole('listitem').filter({ hasText: '1 lançamento' })).toBeVisible()
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true,
  )
  await page.getByRole('button', { name: 'Trazer para o app' }).click()

  const resumo = page.getByRole('navigation', { name: 'Resumo' })
  await expect(resumo.getByRole('link', { name: /^Gastos de/ })).toContainText('R$ 40,00')
  await expect(resumo.getByRole('link', { name: /Saldo das contas/ })).toContainText('R$ 60,00')
  await expect(resumo.getByRole('link', { name: /Leo te deve/ })).toContainText('R$ 70,00')
  await expect(resumo.getByRole('link', { name: /Viagem/ })).toContainText('R$ 250,00')

  await irPara(page, 'Configurações')
  await page.getByRole('link', { name: 'Trazer dados' }).click()
  await escolher(page, DOCUMENTOS)
  await expect(page.getByRole('heading', { name: 'Nada novo' })).toBeVisible()
  await expect(page.getByText('7 registros já estão no app')).toBeVisible()
  expect(erros).toEqual([])
})

test('quem já tem a conta com o mesmo nome continua com ela', async ({ page }) => {
  await entrar(page)
  await criarPrimeiraConta(page, 'banco azul', '500')
  await irPara(page, 'Configurações')
  await page.getByRole('link', { name: 'Trazer dados' }).click()
  await escolher(page, DOCUMENTOS)
  await expect(page.getByText('2 registros já estão no app')).toBeVisible()
  await page.getByRole('button', { name: 'Trazer para o app' }).click()
  const resumo = page.getByRole('navigation', { name: 'Resumo' })
  await expect(resumo.getByRole('link', { name: /Saldo das contas/ })).toContainText('R$ 460,00')
})
