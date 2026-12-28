import { expect, test } from '@playwright/test'
import {
  criarPrimeiraConta,
  entrar,
  irPara,
  limparBanco,
  resumoDoMes,
  vigiarErros,
} from './apoio.ts'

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
  await expect(secao.getByText(/Adicionar à tela inicial/)).toBeVisible()
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true,
  )

  await page.evaluate(`void window.dispatchEvent(new Event('appinstalled'))`)
  await expect(secao).toBeHidden()
  expect(erros).toEqual([])
})

test('no celular, o Início convida a instalar e respeita o "Agora não"', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'no computador não há convite')
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco', '100,00')
  await irPara(page, 'Início')
  const convite = page.getByRole('region', { name: 'Instalar no celular' })
  await convite.getByRole('button', { name: 'Ver como' }).click()
  await expect(convite.getByText(/Adicionar à tela inicial/)).toBeVisible()
  await convite.getByRole('button', { name: 'Agora não' }).click()
  await expect(convite).toBeHidden()
  await page.reload()
  await expect(resumoDoMes(page)).toBeVisible()
  await expect(convite).toBeHidden()
})
