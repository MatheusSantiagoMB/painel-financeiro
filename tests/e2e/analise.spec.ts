import { readFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import { criarPrimeiraConta, entrar, irPara, limparBanco, vigiarErros } from './apoio.ts'

test.beforeEach(limparBanco)

const folha = (page: Page) => page.getByRole('dialog')
const semRolagem = async (page: Page) =>
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true,
  )

async function gastar(page: Page, valor: string, categoria: string) {
  await page.getByRole('button', { name: 'Lançar', exact: true }).filter({ visible: true }).click()
  await folha(page).getByLabel('Valor (R$)').fill(valor)
  await folha(page).getByLabel('Categoria').selectOption({ label: categoria })
  await folha(page).getByRole('button', { name: 'Salvar gasto' }).click()
  await expect(folha(page)).toBeHidden()
}

test('gráficos: os números batem com a lista', async ({ page }) => {
  const erros = vigiarErros(page)
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '1.000')
  await gastar(page, '50', 'Lazer')
  await gastar(page, '150', 'Mercado')
  await irPara(page, 'Gráficos')
  const onde = page.getByRole('region', { name: 'Para onde foi o dinheiro' })
  await expect(onde).toContainText(/R\$\s200,00/)
  await expect(onde.getByRole('listitem').first()).toContainText(/Mercado\s*R\$\s150,00/)
  await expect(page.getByRole('row')).toHaveCount(2)
  await expect(page.getByRole('row').last()).toContainText(/Saiu\s*R\$\s200,00/)
  await semRolagem(page)
  await onde.getByRole('link', { name: /Lazer/ }).click()
  await expect(page.getByRole('button', { name: /Lazer/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Mercado/ })).toHaveCount(0)
  expect(erros).toEqual([])
})

test('patrimônio, cópia completa, planilha, recomeçar e restaurar', async ({ page }) => {
  const erros = vigiarErros(page)
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '1.000')
  await gastar(page, '100', 'Lazer')
  await irPara(page, 'Patrimônio')
  for (const [nome, valor, dono] of [
    ['Caixinha', '500', 'É meu'],
    ['Caixinha da avó', '9.000', 'É de outra pessoa'],
  ] as const) {
    await page.getByRole('button', { name: 'Adicionar valor guardado' }).click()
    await folha(page).getByLabel('Onde está').fill(nome)
    await folha(page).getByLabel('Quanto há hoje').fill(valor)
    await folha(page).getByText(dono).click()
    await folha(page).getByRole('button', { name: 'Salvar valor' }).click()
    await expect(folha(page)).toBeHidden()
  }
  const total = page.getByRole('region', { name: 'Total' })
  await expect(total).toContainText(/R\$\s1\.400,00/)
  await expect(page.getByRole('button', { name: /Caixinha da avó/ })).toBeVisible()
  await semRolagem(page)

  await irPara(page, 'Configurações')
  await page.getByRole('link', { name: 'Seus dados' }).click()
  await semRolagem(page)
  const baixar = async (botao: string) => {
    const [arquivo] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: botao }).click(),
    ])
    return arquivo.path()
  }
  const planilha = readFileSync(await baixar('Baixar planilha'), 'utf8')
  expect(planilha).toContain(';Lazer;Lazer;Banco Azul;-100,00')
  const copia = await baixar('Baixar cópia completa')

  await page.getByRole('button', { name: 'Apagar meu painel' }).click()
  await expect(folha(page).getByRole('button', { name: 'Apagar tudo' })).toBeDisabled()
  await folha(page).getByLabel('Para confirmar').fill('apagar')
  await folha(page).getByRole('button', { name: 'Apagar tudo' }).click()
  await expect(page.getByText('Tudo apagado')).toBeVisible()
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Comece pela sua conta principal' })).toBeVisible()

  await page.getByRole('link', { name: 'Trazer dados de um arquivo' }).click()
  await page.getByLabel('Arquivo de dados').setInputFiles({
    name: 'copia.json',
    mimeType: 'application/json',
    buffer: readFileSync(copia),
  })
  await page.getByRole('button', { name: 'Trazer para o app' }).click()
  const resumo = page.getByRole('navigation', { name: 'Resumo' })
  await expect(resumo.getByRole('link', { name: /Patrimônio/ })).toContainText('R$ 1.400,00')
  await expect(resumo.getByRole('link', { name: /^Gastos de/ })).toContainText('R$ 100,00')
  expect(erros).toEqual([])
})
