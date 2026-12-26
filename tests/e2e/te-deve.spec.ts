import { expect, type Page, test } from '@playwright/test'
import { formatarMes, mesDaData, nomeDoMes, somarMesesAoMes } from '../../src/dominio/datas.ts'
import { criarPrimeiraConta, entrar, irPara, limparBanco, vigiarErros } from './apoio.ts'

test.beforeEach(limparBanco)

const folha = (page: Page) => page.getByRole('dialog')
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const mes = mesDaData(hoje)

async function anotar(page: Page, oQue: string, valor: string, parcelas: string, fatura: string) {
  await page.getByRole('button', { name: 'Anotar compra' }).click()
  await folha(page).getByLabel('O que foi').fill(oQue)
  await folha(page).getByLabel('Valor da parcela').fill(valor)
  await folha(page).getByLabel('Quantas parcelas').fill(parcelas)
  await folha(page)
    .getByLabel('Primeira fatura')
    .selectOption({ label: formatarMes(fatura) })
  await folha(page).getByRole('button', { name: 'Salvar compra' }).click()
  await expect(folha(page)).toBeHidden()
}

test('te deve: parcelas por mês, pagamento, atraso, e nada disso vira gasto', async ({ page }) => {
  const erros = vigiarErros(page)
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '100')
  await irPara(page, 'Te deve')
  await page.getByRole('button', { name: 'Adicionar pessoa' }).click()
  await folha(page).getByLabel('Nome').fill('Leo')
  await folha(page).getByRole('button', { name: 'Salvar pessoa' }).click()

  const ficha = page.getByRole('article', { name: 'Leo' })
  await anotar(page, 'Passagem', '100', '3', mes)
  await anotar(page, 'Camisa', '49,90', '1', mes)
  await expect(ficha).toContainText(new RegExp(`Te deve em ${nomeDoMes(mes)}\\s*R\\$\\s149,90`))
  await expect(ficha).toContainText(/R\$\s349,90 ao todo/)

  // No Início aparece quem deve, com o aviso, e os gastos do mês continuam zerados.
  await irPara(page, 'Início')
  const resumo = page.getByRole('navigation', { name: 'Resumo' })
  await expect(resumo.getByRole('link', { name: /Leo te deve/ })).toContainText('R$ 149,90')
  await expect(resumo.getByRole('link', { name: /^Gastos de/ })).toContainText('R$ 0,00')
  await expect(resumo.getByRole('link', { name: /Saldo das contas/ })).toContainText('R$ 100,00')
  await expect(page.getByRole('region', { name: 'Avisos', exact: true })).toContainText(
    /Leo te deve R\$\s149,90/,
  )

  // O pagamento sugerido é o do mês mais antigo. Pagar em partes também funciona.
  await resumo.getByRole('link', { name: /Leo te deve/ }).click()
  await ficha.getByRole('button', { name: 'Recebi' }).click()
  await expect(folha(page).getByLabel('Valor (R$)')).toHaveValue('149,90')
  await folha(page).getByLabel('Valor (R$)').fill('100')
  await folha(page).getByRole('button', { name: 'Anotar pagamento' }).click()
  await expect(ficha).toContainText(/Te deve em \S+\s*R\$\s49,90/)
  await ficha.getByRole('button', { name: 'Recebi' }).click()
  await folha(page).getByRole('button', { name: 'Anotar pagamento' }).click()
  await expect(ficha).toContainText(`Te deve em ${nomeDoMes(somarMesesAoMes(mes, 1))}`)

  // Compra de um mês que já passou: os 149,90 pagos cobrem ela primeiro, e o resto é atraso.
  await anotar(page, 'Livro', '200', '1', somarMesesAoMes(mes, -1))
  await expect(ficha.getByRole('status')).toContainText(/Atrasado: R\$\s50,10/)

  await ficha.getByText(/^Compras/).click()
  await ficha.getByRole('button', { name: /Livro/ }).click()
  await folha(page).getByRole('button', { name: 'Excluir compra' }).click()
  await expect(folha(page)).toBeHidden()
  await expect(ficha.getByRole('status')).toBeHidden()
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true,
  )

  // Nada disso muda a conta nem a lista.
  await irPara(page, 'Lançamentos')
  await expect(page.getByText('Nada registrado em')).toBeVisible()
  await irPara(page, 'Te deve')
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await folha(page).getByRole('button', { name: 'Excluir pessoa' }).click()
  await folha(page)
    .getByRole('button', { name: /^Confirmar/ })
    .click()
  await expect(page.getByRole('button', { name: 'Adicionar pessoa' })).toBeVisible()
  expect(erros).toEqual([])
})
