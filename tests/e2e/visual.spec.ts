import { expect, type Page, test } from '@playwright/test'
import {
  criarPrimeiraConta,
  entrar,
  escolherCategoria,
  irPara,
  limparBanco,
  minhasDespesas,
  resumoDoMes,
  vigiarErros,
} from './apoio.ts'

test.beforeEach(limparBanco)

const letra = (page: Page) =>
  page.evaluate<string>('getComputedStyle(document.documentElement).fontSize')

/** Compara com a tela do aparelho: no celular, a página alarga a janela quando algo estoura. */
async function cabeNaTela(page: Page) {
  const largura = page.viewportSize()?.width ?? 0
  expect(await page.evaluate<number>('document.documentElement.scrollWidth')).toBeLessThanOrEqual(
    largura,
  )
}

test('Gastei e Recebi anotam direto do Início', async ({ page }) => {
  const erros = vigiarErros(page)
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco', '100,00')
  await irPara(page, 'Início')
  const atalhos = page.getByRole('navigation', { name: 'Anotar' })

  await atalhos.getByRole('link', { name: 'Gastei' }).click()
  const folha = page.getByRole('dialog', { name: 'Quanto você gastou?' })
  await folha.getByLabel('Valor (R$)').fill('30')
  // Sem escolher o desenho, o erro aparece junto dele.
  await folha.getByRole('button', { name: 'Salvar gasto' }).click()
  await expect(folha.getByRole('group', { name: 'Categoria' })).toContainText(/categoria/i)
  await escolherCategoria(folha, 'Mercado')
  await folha.getByRole('button', { name: 'Salvar gasto' }).click()
  await expect(folha).toBeHidden()
  await expect(minhasDespesas(page)).toContainText(/R\$\s30,00/)

  await atalhos.getByRole('link', { name: 'Recebi' }).click()
  const entrada = page.getByRole('dialog', { name: 'Quanto você recebeu?' })
  await entrada.getByLabel('Valor (R$)').fill('200')
  await escolherCategoria(entrada, 'Renda extra')
  await entrada.getByRole('button', { name: 'Salvar entrada' }).click()
  await expect(entrada).toBeHidden()
  await expect(resumoDoMes(page)).toContainText(/Ainda dá para gastar em \S+\s*R\$\s170,00/)
  // Fechou de vez: recarregar não abre o formulário de novo.
  await page.reload()
  await expect(resumoDoMes(page)).toBeVisible()
  await expect(page.getByRole('dialog')).toBeHidden()
  expect(erros).toEqual([])
})

test('o tamanho do texto muda na hora, fica salvo e nada estoura no maior', async ({ page }) => {
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco', '123.456,00')
  expect(await letra(page)).toBe('18px')
  await irPara(page, 'Configurações')
  const tamanhos = page.getByRole('group', { name: 'Tamanho do texto' })
  await tamanhos.getByText('Normal', { exact: true }).click()
  expect(await letra(page)).toBe('16px')
  await tamanhos.getByText('Muito grande', { exact: true }).click()
  await page.reload()
  await expect(tamanhos).toBeVisible()
  expect(await letra(page)).toBe('20px')

  for (const tela of [
    '',
    'lancamentos',
    'casa',
    'fixas',
    'cartoes',
    'receber',
    'reserva',
    'configuracoes',
    'contas',
    'categorias',
    'graficos',
    'patrimonio',
    'plano',
    'dados',
    'importar',
    'acessos',
  ]) {
    await page.goto(`/#/${tela}`)
    await expect(page.getByRole('main')).toBeVisible()
    await expect(page.getByText(/^Carregando/)).toHaveCount(0)
    await cabeNaTela(page)
  }
})
