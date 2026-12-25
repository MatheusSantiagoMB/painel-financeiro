import { expect, test } from '@playwright/test'

test('entrar, ver a tela inicial, recarregar uma rota interna e sair', async ({ page }) => {
  const errosNoConsole: string[] = []
  page.on('console', (mensagem) => {
    if (mensagem.type() === 'error') errosNoConsole.push(mensagem.text())
  })
  page.on('pageerror', (erro) => errosNoConsole.push(erro.message))

  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Entrar com o Google' })).toBeVisible()
  await page.getByRole('button', { name: 'Entrar como usuário local' }).click()
  await expect(page.getByRole('heading', { name: 'Painel em construção' })).toBeVisible()

  await page.getByRole('link', { name: 'Configurações' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Configurações' })).toBeVisible()

  await page.getByRole('button', { name: 'Sair' }).click()
  await expect(page.getByRole('button', { name: 'Entrar com o Google' })).toBeVisible()
  expect(errosNoConsole).toEqual([])
})

test('sem login, uma rota interna mostra só a entrada', async ({ page }) => {
  await page.goto('/#/configuracoes')
  await expect(page.getByRole('button', { name: 'Entrar com o Google' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Configurações' })).toBeHidden()
})

test('conta fora da lista vê o próprio UID', async ({ page, request }) => {
  const email = `intruso-${Date.now()}-${Math.random()}@local.test`
  const resposta = await request.post(
    'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo',
    { data: { email, password: 'senha-local', returnSecureToken: true } },
  )
  const { localId } = await resposta.json()
  // Troca só o e-mail do login local, para entrar como alguém que as regras não liberam.
  await page.route('**/accounts:signInWithPassword**', (rota) =>
    rota.continue({ postData: { ...rota.request().postDataJSON(), email } }),
  )

  await page.goto('/')
  await page.getByRole('button', { name: 'Entrar como usuário local' }).click()
  await expect(page.getByRole('heading', { name: 'Acesso não liberado' })).toBeVisible()
  await expect(page.getByText(localId, { exact: true })).toBeVisible()
})
