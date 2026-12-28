import { expect, test } from '@playwright/test'
import { z } from 'zod'
import { criarPrimeiraConta, irPara, limparBanco } from './apoio.ts'

test.beforeEach(limparBanco)
test.use({ baseURL: 'http://localhost:4175' })

const guardados = `caches.open('app-1').then((c) => c.keys()).then((r) => r.map((x) => x.url))`

test('instalado: abre sem internet, avisa e volta quando a conexão volta', async ({
  page,
  context,
}) => {
  await page.goto('/painel/')
  await page.evaluate('navigator.serviceWorker.ready.then(() => true)')
  await page.getByRole('button', { name: 'Entrar como usuário local' }).click()
  await criarPrimeiraConta(page, 'Banco Azul', '100')
  await irPara(page, 'Início')
  await expect(page.getByRole('region', { name: 'Resumo do mês' })).toBeVisible()

  // Só arquivos do próprio site ficam no aparelho.
  const urls = z.array(z.string()).parse(await page.evaluate(guardados))
  expect(urls).toContain('http://localhost:4175/painel/')
  expect(urls.filter((u) => !u.startsWith('http://localhost:4175/painel/'))).toEqual([])

  await context.setOffline(true)
  await page.route('**/127.0.0.1:*/**', (rota) => rota.abort())
  await page.reload()
  await expect(page.getByText('Você está sem internet')).toBeVisible({ timeout: 20_000 })

  // Volta sem a pessoa tocar em nada.
  await page.unroute('**/127.0.0.1:*/**')
  await context.setOffline(false)
  await expect(page.getByRole('region', { name: 'Resumo do mês' })).toBeVisible()
})

test('versão nova aparece ao abrir, sem ficar presa na guardada', async ({ page }) => {
  await page.goto('/painel/')
  await page.evaluate('navigator.serviceWorker.ready.then(() => true)')
  await page.evaluate(
    `caches.open('app-1').then((c) => c.put('./', new Response('<title>velha</title>', { headers: { 'Content-Type': 'text/html' } })))`,
  )
  await page.reload()
  await expect(page).toHaveTitle('Painel financeiro')
  await expect(page.getByRole('button', { name: 'Entrar com o Google' })).toBeVisible()
})

test('o manifesto tem o que Android e iPhone pedem para instalar', async ({ page, request }) => {
  await page.goto('/painel/')
  const endereco = await page.locator('link[rel="manifest"]').getAttribute('href')
  const manifesto = z
    .object({
      display: z.literal('standalone'),
      start_url: z.string(),
      icons: z.array(
        z.object({ src: z.string(), sizes: z.string(), purpose: z.string().optional() }),
      ),
    })
    .parse(await (await request.get(endereco ?? '')).json())
  expect(manifesto.icons.map((i) => i.sizes)).toEqual(
    expect.arrayContaining(['192x192', '512x512']),
  )
  expect(manifesto.icons.some((i) => i.purpose === 'maskable')).toBe(true)
  const iphone = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
  for (const src of [iphone ?? '', ...manifesto.icons.map((i) => `/painel/${i.src}`)]) {
    const icone = await request.get(src)
    expect(icone.headers()['content-type']).toBe('image/png')
  }
})

test('os atalhos do ícone abrem o app já anotando', async ({ page, request }) => {
  const { shortcuts, screenshots } = z
    .object({
      shortcuts: z.array(z.object({ url: z.string() })),
      screenshots: z.array(z.object({ src: z.string() })),
    })
    .parse(await (await request.get('/painel/manifest.webmanifest')).json())
  for (const { src } of screenshots) {
    expect((await request.get(`/painel/${src}`)).headers()['content-type']).toBe('image/png')
  }
  await page.goto('/painel/')
  await page.getByRole('button', { name: 'Entrar como usuário local' }).click()
  await criarPrimeiraConta(page, 'Banco Azul', '100')
  await page.goto(`/painel/${shortcuts[0]?.url}`)
  await page.reload()
  await expect(page.getByRole('dialog', { name: 'Quanto você gastou?' })).toBeVisible()
})

test('com o app aberto: avisa sem conexão e oferece a versão nova', async ({ page, context }) => {
  await page.goto('/painel/')
  await page.getByRole('button', { name: 'Entrar como usuário local' }).click()
  await criarPrimeiraConta(page, 'Banco Azul', '100')
  const aviso = page.getByText('Sem conexão. Você pode olhar, mas não salvar.')
  await expect(aviso).toBeHidden()
  await context.setOffline(true)
  await expect(aviso).toBeVisible()
  await context.setOffline(false)
  await expect(aviso).toBeHidden()

  // Publicaram outra versão enquanto o app estava aberto.
  await page.route('**/painel/', (rota) =>
    rota.fulfill({
      contentType: 'text/html',
      body: '<script type="module" src="/painel/assets/index-outra.js"></script>',
    }),
  )
  await page.evaluate(`void document.dispatchEvent(new Event('visibilitychange'))`)
  await expect(page.getByText('Saiu uma versão nova do app')).toBeVisible()
  await page.unroute('**/painel/')
  await page.getByRole('button', { name: 'Atualizar' }).click()
  await expect(page.getByText('Nada registrado em')).toBeVisible()
  await expect(page.getByText('Saiu uma versão nova do app')).toBeHidden()
})
