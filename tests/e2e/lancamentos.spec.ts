import { expect, type Page, test } from '@playwright/test'
import { criarPrimeiraConta, entrar, limparBanco, vigiarErros } from './apoio.ts'

test.beforeEach(limparBanco)

interface Lancar {
  tipo?: 'Gasto' | 'Entrada' | 'Transferência'
  valor: string
  categoria?: string
  para?: string
  descricao?: string
  data?: string
  oculto?: boolean
}

async function lancar(page: Page, l: Lancar) {
  await page.getByRole('button', { name: 'Lançar', exact: true }).click()
  const folha = page.getByRole('dialog')
  if (l.tipo) await folha.getByText(l.tipo, { exact: true }).click()
  await folha.getByLabel('Valor (R$)').fill(l.valor)
  if (l.categoria) await folha.getByLabel('Categoria').selectOption({ label: l.categoria })
  if (l.para) await folha.getByLabel('Vai para').selectOption({ label: l.para })
  if (l.descricao) await folha.getByLabel('Descrição').fill(l.descricao)
  if (l.data) await folha.getByLabel('Data').fill(l.data)
  if (l.oculto) await folha.getByLabel('Deixar fora dos totais').check()
  await folha.getByRole('button', { name: /^Salvar/ }).click()
  await expect(folha).toBeHidden()
}

const irPara = (page: Page, nome: string) =>
  page.getByRole('link', { name: nome, exact: true }).click()

/** Texto da tela com espaço comum no lugar do que o Intl usa depois de "R$". */
async function temTexto(page: Page, papel: 'region' | 'main', nome: string, textos: string[]) {
  const alvo = papel === 'main' ? page.getByRole('main') : page.getByRole('region', { name: nome })
  for (const texto of textos) await expect(alvo).toContainText(texto)
}

test('um mês de lançamentos: saldo e totais batem com a conta feita à mão', async ({ page }) => {
  const erros = vigiarErros(page)
  const amanha = new Date(Date.now() + 24 * 60 * 60 * 1000).toLocaleDateString('en-CA', {
    timeZone: 'America/Sao_Paulo',
  })
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '1.000,00')

  await irPara(page, 'Contas')
  await page.getByRole('button', { name: 'Nova conta' }).click()
  await page.getByLabel('Nome da conta').fill('Reserva')
  await page.getByLabel('Tipo').selectOption({ label: 'Poupança' })
  await page.getByLabel('Saldo inicial').fill('50')
  await page.getByLabel('Esse saldo é negativo').check()
  await page.getByRole('button', { name: 'Salvar conta' }).click()
  await expect(page.getByRole('button', { name: /Reserva/ })).toContainText('−R$ 50,00')

  await irPara(page, 'Lançamentos')
  await lancar(page, { valor: '25,90', categoria: 'Mercado', descricao: 'Feira de sábado' })
  await lancar(page, { tipo: 'Entrada', valor: '3.000', categoria: 'Salário' })
  await lancar(page, {
    tipo: 'Entrada',
    valor: '5,90',
    categoria: 'Mercado',
    descricao: 'Devolução',
  })
  await lancar(page, { tipo: 'Transferência', valor: '500', para: 'Reserva' })
  await lancar(page, { valor: '10', categoria: 'Lazer', oculto: true })
  await lancar(page, { valor: '100', categoria: 'Moradia', descricao: 'Futuro', data: amanha })

  // Entradas: 3.000. Gastos: 25,90 − 5,90 de estorno. Fora: transferência, oculto e futuro.
  await temTexto(page, 'region', 'Totais', ['+R$ 3.000,00', '−R$ 20,00', '+R$ 2.980,00'])

  // Banco Azul: 1.000 − 25,90 + 3.000 + 5,90 − 500 − 10. Reserva: −50 + 500.
  await irPara(page, 'Contas')
  await expect(page.getByRole('button', { name: /Banco Azul/ })).toContainText('R$ 3.470,00')
  await expect(page.getByRole('button', { name: /Reserva/ })).toContainText('R$ 450,00')
  await temTexto(page, 'main', '', ['Saldo total hoje: R$ 3.920,00'])

  await page.getByRole('button', { name: 'Esconder valores' }).click()
  await expect(page.getByRole('main')).not.toContainText('3.470,00')
  expect(erros).toEqual([])
})

test('busca, filtro na URL, edição, exclusão e desfazer', async ({ page }) => {
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '')
  await lancar(page, { valor: '30', categoria: 'Mercado', descricao: 'Feira de sábado' })
  await lancar(page, { valor: '12', categoria: 'Saúde', descricao: 'Remédio' })
  const feira = page.getByRole('button', { name: /Feira de sábado/ })
  const remedio = page.getByRole('button', { name: /Remédio/ })

  await page.getByLabel('Buscar').fill('SABADO')
  await expect(remedio).toBeHidden()
  await expect(feira).toBeVisible()
  await page.reload()
  await expect(feira).toBeVisible()
  await expect(remedio).toBeHidden()
  await page.getByLabel('Buscar').fill('nada disso')
  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await expect(remedio).toBeVisible()
  await expect(page.getByLabel('Buscar')).toHaveValue('')

  await feira.click()
  await expect(page.getByLabel('Valor (R$)')).toHaveValue('30,00')
  await page.getByLabel('Valor (R$)').fill('10.5')
  await page.getByRole('button', { name: 'Salvar gasto' }).click()
  await expect(page.getByText('Escreva como 25,90')).toBeVisible()
  await page.getByLabel('Valor (R$)').fill('31,50')
  await page.getByRole('button', { name: 'Salvar gasto' }).click()
  await expect(feira).toContainText('−R$ 31,50')

  await feira.click()
  await page.getByRole('button', { name: 'Excluir' }).click()
  await expect(feira).toBeHidden()
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(feira).toContainText('−R$ 31,50')
})

test('transferência: editar e excluir mexe nas duas pontas', async ({ page }) => {
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '100')
  await irPara(page, 'Contas')
  await page.getByRole('button', { name: 'Nova conta' }).click()
  await page.getByLabel('Nome da conta').fill('Reserva')
  await page.getByRole('button', { name: 'Salvar conta' }).click()
  const azul = page.getByRole('button', { name: /Banco Azul/ })
  const reserva = page.getByRole('button', { name: /Reserva/ })

  await lancar(page, { tipo: 'Transferência', valor: '40', para: 'Reserva' })
  await expect(azul).toContainText('R$ 60,00')
  await expect(reserva).toContainText('R$ 40,00')

  await irPara(page, 'Lançamentos')
  const linha = page.getByRole('button', { name: /De Banco Azul para Reserva/ })
  await expect(linha).toHaveCount(1)
  await linha.click()
  await page.getByLabel('Valor (R$)').fill('70')
  await page.getByRole('button', { name: 'Salvar transferência' }).click()
  await expect(linha).toContainText('R$ 70,00')
  await irPara(page, 'Contas')
  await expect(azul).toContainText('R$ 30,00')
  await expect(reserva).toContainText('R$ 70,00')

  await irPara(page, 'Lançamentos')
  await linha.click()
  await page.getByRole('button', { name: 'Excluir' }).click()
  await expect(page.getByText('Nada registrado em')).toBeVisible()
  await irPara(page, 'Contas')
  await expect(azul).toContainText('R$ 100,00')
  await expect(reserva).toContainText('R$ 0,00')
})

test('sem conexão: avisa, guarda o que foi digitado e não duplica ao tentar de novo', async ({
  page,
}) => {
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '')
  await page.getByRole('button', { name: 'Lançar', exact: true }).click()
  const folha = page.getByRole('dialog')
  await folha.getByLabel('Valor (R$)').fill('8')
  await folha.getByLabel('Categoria').selectOption({ label: 'Lazer' })

  await page.route('**/127.0.0.1:8080/**', (rota) => rota.abort())
  await folha.getByRole('button', { name: 'Salvar gasto' }).click()
  await expect(folha.getByRole('alert')).toContainText('Não consegui confirmar', {
    timeout: 25_000,
  })
  await expect(folha.getByLabel('Valor (R$)')).toHaveValue('8')

  await page.unroute('**/127.0.0.1:8080/**')
  await folha.getByRole('button', { name: 'Salvar gasto' }).click()
  await expect(folha).toBeHidden({ timeout: 25_000 })
  await page.reload()
  await expect(page.getByRole('button', { name: /Lazer/ })).toHaveCount(1)
})

test('resposta perdida: o valor corrigido na nova tentativa é o que fica', async ({ page }) => {
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '')
  await page.getByRole('button', { name: 'Lançar', exact: true }).click()
  const folha = page.getByRole('dialog')
  await folha.getByLabel('Valor (R$)').fill('80')
  await folha.getByLabel('Categoria').selectOption({ label: 'Lazer' })

  // O servidor grava, mas a resposta não chega. Enquanto isso, a folha não fecha.
  await page.route('**/documents:commit*', async (rota) => {
    await new Promise((pronto) => setTimeout(pronto, 500))
    await rota.fetch()
    await rota.abort()
  })
  await folha.getByRole('button', { name: 'Salvar gasto' }).click()
  await expect(folha.getByRole('button', { name: 'Salvando…' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(folha.getByRole('alert')).toBeVisible({ timeout: 25_000 })
  await expect(folha.getByRole('radio', { name: 'Transferência' })).toBeDisabled()

  await page.unroute('**/documents:commit*')
  await folha.getByLabel('Valor (R$)').fill('85')
  await folha.getByRole('button', { name: 'Salvar gasto' }).click()
  await expect(folha).toBeHidden({ timeout: 25_000 })
  await page.reload()
  await expect(page.getByRole('button', { name: /Lazer/ })).toHaveCount(1)
  await expect(page.getByRole('button', { name: /Lazer/ })).toContainText('−R$ 85,00')
})

test('categorias: criar, editar e arquivar', async ({ page }) => {
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '')
  await irPara(page, 'Configurações')
  await page.getByRole('link', { name: 'Abrir categorias' }).click()
  await page.getByRole('button', { name: 'Nova categoria' }).click()
  await page.getByRole('button', { name: 'Salvar categoria' }).click()
  await expect(page.getByText('Dê um nome')).toBeVisible()
  await page.getByLabel('Nome da categoria').fill('Bichos')
  await page.getByRole('radio', { name: 'Animal' }).press('Space')
  await expect(page.getByRole('radio', { name: 'Animal' })).toBeChecked()
  await page.getByRole('button', { name: 'Salvar categoria' }).click()
  await page.getByRole('button', { name: 'Bichos', exact: true }).click()
  await page.getByLabel('Nome da categoria').fill('Pets')
  await page.getByRole('button', { name: 'Salvar categoria' }).click()
  await page.getByRole('button', { name: 'Pets', exact: true }).click()
  await page.getByRole('button', { name: 'Arquivar categoria' }).click()
  await expect(page.getByRole('button', { name: 'Reativar Pets' })).toBeVisible()

  await page.getByRole('button', { name: 'Lançar', exact: true }).click()
  await expect(page.getByLabel('Categoria').getByRole('option', { name: 'Pets' })).toHaveCount(0)
})
