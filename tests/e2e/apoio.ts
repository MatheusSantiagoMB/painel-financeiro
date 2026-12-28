import { expect, type Locator, type Page } from '@playwright/test'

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
  await irPara(page, 'Lançamentos')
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

/** Abre qualquer tela pelo caminho que a pessoa faria. */
export async function irPara(page: Page, nome: string) {
  const menu = page.getByRole('navigation', { name: 'Principal' })
  // Logo após recarregar, o menu ainda não existe.
  await expect(menu).toBeVisible()
  const abas: Record<string, string> = { Lançamentos: 'Pessoais', Casa: 'Da casa', Fixas: 'Fixas' }
  const doMenu = menu.getByRole('link', { name: abas[nome] ? 'Despesas' : nome, exact: true })
  if (abas[nome]) {
    await doMenu.click()
    return page
      .getByRole('navigation', { name: 'Partes de Despesas' })
      .getByRole('link', { name: abas[nome] })
      .click()
  }
  if (await doMenu.isVisible()) return doMenu.click()
  const configuracoes = menu.getByRole('link', { name: 'Configurações' })
  if (await configuracoes.isVisible()) await configuracoes.click()
  else {
    // No celular, a engrenagem fica no Início.
    await menu.getByRole('link', { name: 'Início', exact: true }).click()
    await page.getByRole('main').getByRole('link', { name: 'Configurações' }).click()
  }
  const dentro: Record<string, string> = {
    Contas: 'Contas e cartões',
    Plano: 'Teto e outras metas',
  }
  if (nome === 'Configurações') return
  await page.getByRole('link', { name: dentro[nome] ?? nome, exact: true }).click()
}

/** O bloco do Início com quanto ainda dá para gastar. */
export const resumoDoMes = (page: Page) => page.getByRole('region', { name: 'Resumo do mês' })
export const minhasDespesas = (page: Page) =>
  page.getByRole('region', { name: /^Minhas despesas de/ })

/** O saldo aparece em Contas. */
export async function conferirSaldo(page: Page, conta: string, saldo: string) {
  await irPara(page, 'Contas')
  await expect(page.getByRole('button', { name: new RegExp(conta) })).toContainText(saldo)
}

/** Em Fixas, cada bloco vem fechado, só com o total. */
export const abrirBloco = (page: Page, nome: string) =>
  page.getByRole('region', { name: nome }).locator('summary').click()

/** O botão de anotar da tela. No celular, o Início tem no lugar dele o Gastei e o Recebi. */
export async function abrirAnotar(page: Page) {
  const menu = page.getByRole('navigation', { name: 'Principal' })
  await expect(menu).toBeVisible()
  const botao = page.getByRole('button', { name: 'Anotar', exact: true }).filter({ visible: true })
  if (!(await botao.isVisible())) await irPara(page, 'Lançamentos')
  await botao.click()
}

/** As categorias são desenhos: um toque escolhe. */
export async function escolherCategoria(folha: Locator, nome: string) {
  const grupo = folha.getByRole('group', { name: 'Categoria' })
  await expect(grupo).toBeVisible()
  const opcao = grupo.getByText(nome, { exact: true })
  // Em uma entrada, as categorias de gasto ficam dentro de "Estorno".
  if (!(await opcao.isVisible())) await grupo.getByText('Estorno de um gasto').click()
  await opcao.click()
  await expect(grupo.getByRole('radio', { name: nome, exact: true })).toBeChecked()
}
