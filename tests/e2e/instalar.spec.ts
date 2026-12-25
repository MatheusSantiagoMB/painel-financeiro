import { expect, test } from '@playwright/test'
import { criarPrimeiraConta, entrar, limparBanco, vigiarErros } from './apoio.ts'

test.beforeEach(limparBanco)

test('Configurações ensina a instalar e usa o convite do navegador quando existe', async ({
  page,
}) => {
  const erros = vigiarErros(page)
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco', '100,00')
  await page.goto('/#/configuracoes')

  const secao = page.getByRole('region', { name: 'Instalar no celular' })
  await expect(secao).toBeVisible()
  await page.evaluate(`void window.dispatchEvent(
    Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => {} }),
  )`)
  await secao.getByRole('button', { name: 'Instalar aplicativo' }).click()
  // O convite vale uma vez: depois dele, sobra a explicação.
  await expect(secao.getByText('iPhone:')).toBeVisible()
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true,
  )

  await page.evaluate(`void window.dispatchEvent(new Event('appinstalled'))`)
  await expect(secao).toBeHidden()
  expect(erros).toEqual([])
})
