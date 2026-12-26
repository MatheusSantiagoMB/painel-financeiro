import { expect, type Page } from '@playwright/test'

/** Apaga os dados do emulador. Só fala com 127.0.0.1: nunca toca no banco real. */
export async function limparBanco() {
  const resposta = await fetch(
    'http://127.0.0.1:8080/emulator/v1/projects/demo-financeiro/databases/(default)/documents',
    { method: 'DELETE' },
  )
  expect(resposta.ok).toBe(true)
}

export async function entrar(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Entrar como usuário local' }).click()
}

export async function criarPrimeiraConta(page: Page, nome: string, saldo: string) {
  await expect(page.getByRole('heading', { name: 'Comece pela sua conta principal' })).toBeVisible()
  await page.getByLabel('Nome da conta').fill(nome)
  await page.getByLabel('Saldo inicial').fill(saldo)
  await page.getByRole('button', { name: 'Criar conta' }).click()
  // O app abre no Início; os testes começam pela lista do mês.
  await page.getByRole('link', { name: 'Lançamentos', exact: true }).click()
  await expect(page.getByText('Nada registrado em')).toBeVisible()
}

export function vigiarErros(page: Page): string[] {
  const erros: string[] = []
  page.on('console', (mensagem) => {
    if (mensagem.type() === 'error') erros.push(mensagem.text())
  })
  page.on('pageerror', (erro) => erros.push(erro.message))
  return erros
}

/** No celular, Configurações fica no Início e Contas, dentro dela. */
export async function irPara(page: Page, nome: string) {
  const menu = page.getByRole('navigation', { name: 'Principal' })
  // Logo após recarregar, o menu ainda não existe.
  await expect(menu).toBeVisible()
  const link = menu.getByRole('link', { name: nome, exact: true })
  if (await link.isVisible()) return link.click()
  await page.getByRole('link', { name: 'Início', exact: true }).click()
  if (nome === 'Te deve') {
    return page
      .getByRole('navigation', { name: 'Resumo' })
      .getByRole('link', { name: /te deve/i })
      .first()
      .click()
  }
  const doInicio: Record<string, RegExp> = {
    Cartões: /^Fatura/,
    Gráficos: /Para onde foi/,
    Patrimônio: /Patrimônio/,
  }
  if (doInicio[nome]) {
    return page
      .getByRole('navigation', { name: 'Resumo' })
      .getByRole('link', { name: doInicio[nome] })
      .first()
      .click()
  }
  await page.getByRole('main').getByRole('link', { name: 'Configurações' }).click()
  if (nome === 'Contas') await page.getByRole('link', { name: 'Abrir contas' }).click()
}
