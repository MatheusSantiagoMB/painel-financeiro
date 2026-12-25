import { type Browser, expect, type Page, test } from '@playwright/test'
import { criarPrimeiraConta, entrar, limparBanco, vigiarErros } from './apoio.ts'

test.beforeEach(limparBanco)

const HOJE = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const brasileira = (data: string) => data.split('-').reverse().join('/')

/** Abre outro navegador, com o login de outra pessoa da casa. */
async function entrarComo(browser: Browser, quem: 'mae' | 'irma'): Promise<Page> {
  const contexto = await browser.newContext({ viewport: test.info().project.use.viewport ?? null })
  const page = await contexto.newPage()
  await page.route('**/accounts:signInWithPassword**', (rota) =>
    rota.continue({
      postData: { ...rota.request().postDataJSON(), email: `${quem}@local.test` },
    }),
  )
  await entrar(page)
  return page
}

const abrirCasa = (page: Page) => page.getByRole('link', { name: 'Casa', exact: true }).click()

async function comecarCasa(page: Page) {
  await abrirCasa(page)
  await page.getByRole('button', { name: 'Começar a área da casa' }).click()
  await page.getByLabel('Nome').fill('Leo')
  await page.getByRole('button', { name: 'Salvar pessoa' }).click()
  await page.getByRole('link', { name: 'Convidar ou editar' }).click()
  for (const [nome, email, lanca] of [
    ['Mãe', 'MAE@local.test', true],
    ['Irmã', 'irma@local.test', false],
  ] as const) {
    await page.getByRole('button', { name: 'Convidar pessoa' }).click()
    await page.getByLabel('Nome').fill(nome)
    await page.getByLabel('E-mail da conta Google').fill(email)
    if (lanca) await page.getByLabel('Lança e divide as faturas').check()
    await page.getByRole('button', { name: 'Salvar pessoa' }).click()
    await expect(page.getByRole('button', { name: `Editar ${nome}` })).toBeVisible()
  }
  await page.getByRole('link', { name: 'Voltar para a casa' }).click()
}

const linhaCsv = (descricao: string, valor: string, parcela = 'Única') =>
  `${brasileira(HOJE)};PESSOA FICTICIA;1111;Mercado;${descricao};${parcela};0;0;${valor}`
const csv = (linhas: string[]) =>
  Buffer.from(
    [
      'Data de Compra;Nome no Cartão;Final do Cartão;Categoria;Descrição;Parcela;Valor (em US$);Cotação (em R$);Valor (em R$)',
      ...linhas,
    ].join('\n'),
    'latin1',
  )

async function escolherArquivo(page: Page, name: string, mimeType: string, buffer: Buffer) {
  await page.getByLabel('Arquivo da fatura').setInputFiles({ name, mimeType, buffer })
}

const dividir = (page: Page, compra: string, quem: string) =>
  page
    .getByRole('group', { name: `De quem é ${compra}`, exact: true })
    .getByRole('button', { name: quem, exact: true })
    .click()

const partes = (page: Page) => page.getByRole('region', { name: 'Parte de cada um' })

test('a mãe divide a fatura e a parte de cada um chega ao painel certo', async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000)
  const erros = vigiarErros(page)
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '1.000')
  await comecarCasa(page)
  await page.getByRole('button', { name: 'Usar esta conta' }).click()
  await expect(page.getByText(/entra sozinha como gasto em Banco Azul/)).toBeVisible()

  // A mãe não precisa criar conta para usar a casa.
  const mae = await entrarComo(browser, 'mae')
  const errosDaMae = vigiarErros(mae)
  await mae.getByRole('link', { name: 'Ir só para a área da casa' }).click()
  await mae.getByRole('link', { name: 'Nova fatura' }).click()
  await escolherArquivo(
    mae,
    `Fatura_${HOJE}.csv`,
    'text/csv',
    csv([
      linhaCsv('MERCADO CENTRAL', '100.00'),
      linhaCsv('LOJA DE ROUPA', '45.50', '2/3'),
      linhaCsv('FARMACIA', '10.01'),
      linhaCsv('ESTORNO LOJA', '-20.00'),
      linhaCsv('Inclusao de Pagamento', '-900.00'),
    ]),
  )
  await expect(mae.getByText(/4 compras, somando/)).toContainText('R$ 135,51')
  await expect(mae.getByText(/pagamento da fatura anterior/)).toBeVisible()
  await mae.getByLabel('Total da fatura').fill('140,51')
  await mae.getByRole('button', { name: 'Criar fatura' }).click()
  await expect(mae.getByText(/Faltam R\$\s5,00 para o total/)).toBeVisible()

  // Compra que ficou de fora do arquivo, lançada à mão.
  await mae.getByRole('button', { name: 'Lançar compra' }).click()
  const folha = mae.getByRole('dialog')
  await folha.getByRole('button', { name: 'Salvar compra' }).click()
  await expect(folha.getByText('Escreva a loja ou o motivo')).toBeVisible()
  await folha.getByLabel('Loja').fill('PADARIA')
  await folha.getByLabel('Valor (R$)').fill('5')
  await folha.getByRole('button', { name: 'Irmã' }).click()
  await folha.getByRole('button', { name: 'Salvar compra' }).click()
  await expect(folha.getByLabel('Loja')).toHaveValue('')
  await mae.keyboard.press('Escape')
  await expect(mae.getByText('A soma bate com o total da fatura.')).toBeVisible()

  await dividir(mae, 'MERCADO CENTRAL', 'Todos')
  await dividir(mae, 'LOJA DE ROUPA', 'Leo')
  await dividir(mae, 'FARMACIA', 'Leo')
  await dividir(mae, 'FARMACIA', 'Mãe')
  await expect(mae.getByText('Falta 1 compra de 5')).toBeVisible()
  await dividir(mae, 'ESTORNO LOJA', 'Leo')
  await expect(mae.getByText('Tudo dividido e salvo')).toBeVisible()

  // Mercado (ordem 0): 33,34 + 33,33 + 33,33. Farmácia (ordem 2, par): 5,01 + 5,00.
  // Leo: 33,34 + 45,50 + 5,01 − 20. Mãe: 33,33 + 5,00. Irmã: 33,33 + 5. Soma: 140,51.
  await mae.getByRole('button', { name: 'Concluir fatura' }).click()
  await expect(partes(mae).getByRole('listitem').filter({ hasText: 'Leo' })).toContainText(
    /R\$\s63,85/,
  )
  await expect(partes(mae).getByRole('listitem').filter({ hasText: 'Mãe' }).first()).toContainText(
    /R\$\s38,33/,
  )
  await expect(partes(mae).getByRole('listitem').filter({ hasText: 'Irmã' })).toContainText(
    /R\$\s38,33/,
  )
  await expect(mae.getByRole('button', { name: 'Concluir fatura' })).toBeHidden()

  // A irmã acompanha, mas não mexe.
  const irma = await entrarComo(browser, 'irma')
  await irma.getByRole('link', { name: 'Ir só para a área da casa' }).click()
  await expect(irma.getByRole('link', { name: 'Nova fatura' })).toBeHidden()
  await irma.getByRole('link', { name: /^C6/ }).click()
  await irma.getByLabel('Mostrar compras de').selectOption({ label: 'Só de Irmã' })
  await expect(irma.getByText('PADARIA')).toBeVisible()
  await expect(irma.getByText('FARMACIA')).toBeHidden()
  await expect(irma.getByRole('button', { name: 'Reabrir para corrigir' })).toBeHidden()

  // Leo abre o app: a parte dele já está no painel, uma vez só.
  await page.reload()
  await page.getByRole('link', { name: 'Lançamentos', exact: true }).click()
  const minhaParte = page.getByRole('button', { name: /Minha parte: fatura C6/ })
  await expect(minhaParte).toContainText('−R$ 63,85')
  await minhaParte.click()
  await expect(page.getByRole('button', { name: 'Excluir' })).toBeHidden()
  await expect(page.getByLabel('Valor (R$)')).toHaveAttribute('readonly')
  await page.getByLabel('Descrição (opcional)').fill('Cartão da mãe')
  await page.getByRole('button', { name: 'Salvar gasto' }).click()
  await page.getByRole('link', { name: 'Contas', exact: true }).click()
  await expect(page.getByRole('button', { name: /Banco Azul/ })).toContainText('R$ 936,15')

  // A mãe corrige: a farmácia era só dela. O valor muda no painel; a descrição escolhida, não.
  await mae.getByRole('button', { name: 'Marcar Leo como pago' }).click()
  await expect(mae.getByText('Já pagou a Mãe')).toBeVisible()
  await mae.getByRole('button', { name: 'Reabrir para corrigir' }).click()
  await dividir(mae, 'FARMACIA', 'Leo')
  await expect(mae.getByText('Tudo dividido e salvo')).toBeVisible()
  await mae.getByRole('button', { name: 'Concluir fatura' }).click()
  await expect(partes(mae)).toContainText(/Tem R\$\s5,01 a receber de Mãe/)
  await page.reload()
  await page.getByRole('link', { name: 'Lançamentos', exact: true }).click()
  await expect(page.getByRole('button', { name: /Cartão da mãe/ })).toContainText('−R$ 58,84')
  await expect(page.getByRole('button', { name: /Minha parte/ })).toHaveCount(0)

  expect(erros).toEqual([])
  expect(errosDaMae).toEqual([])
})

/** Um PDF com o desenho da fatura do Santander: resumo em cima e compras em duas colunas. */
async function pdfDoSantander(browser: Browser): Promise<Buffer> {
  const page = await browser.newPage()
  const ddmm = `${HOJE.slice(8)}/${HOJE.slice(5, 7)}`
  const linha = (y: number, x: number, valorX: number, texto: string, valor: string) =>
    `<p style="top:${y}px;left:${x}px">${texto}</p><p style="top:${y}px;left:${valorX}px">${valor}</p>`
  await page.setContent(`
    <style>@page{size:595px 842px;margin:0} body{margin:0;font:9px Arial} p{position:absolute;margin:0;white-space:pre}
    section{position:relative;height:840px;break-after:page}</style>
    <section>
      <p style="top:20px;left:30px">Esta é a fatura do seu cartão SANTANDER</p>
      <p style="top:60px;left:30px">Total a Pagar</p><p style="top:60px;left:250px">Vencimento</p>
      <p style="top:75px;left:30px">R$ 380,00</p><p style="top:75px;left:250px">${brasileira(HOJE)}</p>
      <p style="top:75px;left:400px">R$ 5.000,00</p>
    </section>
    <section>
      <p style="top:20px;left:30px">Detalhamento da Fatura</p>
      ${linha(40, 30, 240, 'PESSOA FICTICIA - 1234 XXXX XXXX 5678', '')}
      ${linha(60, 30, 240, `${ddmm} PAGAMENTO DE FATURA-INTERNET`, '-700,00')}
      ${linha(80, 30, 240, `${ddmm} MERCADO CENTRAL`, '80,00')}
      ${linha(80, 310, 520, `${ddmm} POSTO DE GASOLINA`, '150,00')}
      ${linha(100, 310, 520, `${ddmm} LOJA DE MOVEIS 01/10`, '150,00')}
      ${linha(200, 310, 520, '(=) Saldo Desta Fatura', '380,00')}
    </section>`)
  const pdf = await page.pdf({ preferCSSPageSize: true })
  await page.close()
  return pdf
}

test('Santander em PDF, sugestão da fatura anterior e arquivo repetido', async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000)
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '')
  await comecarCasa(page)
  const mae = await entrarComo(browser, 'mae')
  await mae.getByRole('link', { name: 'Ir só para a área da casa' }).click()
  await mae.getByRole('link', { name: 'Nova fatura' }).click()

  await escolherArquivo(mae, 'foto.pdf', 'application/pdf', Buffer.from('%PDF-1.4 quebrado'))
  await expect(mae.getByRole('alert')).toContainText('Não consegui abrir este PDF')
  await escolherArquivo(mae, 'lista.csv', 'text/csv', Buffer.from('a,b\n1,2'))
  await expect(mae.getByRole('alert')).toContainText('Não reconheci este arquivo')

  const arquivo = csv([linhaCsv('MERCADO CENTRAL', '100.00'), linhaCsv('CINEMA', '40.00')])
  await escolherArquivo(mae, `Fatura_${HOJE}.csv`, 'text/csv', arquivo)
  await mae.getByRole('button', { name: 'Criar fatura' }).click()
  await dividir(mae, 'MERCADO CENTRAL', 'Todos')
  await expect(mae.getByText('Falta 1 compra de 2')).toBeVisible()

  // O mesmo arquivo de novo: nada repete, e o que já foi dividido continua.
  await mae.getByRole('link', { name: 'Voltar para a casa' }).click()
  await mae.getByRole('link', { name: 'Nova fatura' }).click()
  await escolherArquivo(mae, `Fatura_${HOJE}.csv`, 'text/csv', arquivo)
  await expect(mae.getByText(/já existe\. As compras novas entram nela/)).toBeVisible()
  await mae.getByRole('button', { name: 'Continuar nesta fatura' }).click()
  await expect(mae.getByText('Falta 1 compra de 2')).toBeVisible()

  await mae.getByRole('link', { name: 'Voltar para a casa' }).click()
  await mae.getByRole('link', { name: 'Nova fatura' }).click()
  await escolherArquivo(mae, 'fatura.pdf', 'application/pdf', await pdfDoSantander(browser))
  await expect(mae.getByText(/3 compras, somando/)).toContainText('R$ 380,00', { timeout: 20_000 })
  await expect(mae.getByLabel('Total da fatura')).toHaveValue('380,00')
  await expect(mae.getByLabel('Vencimento')).toHaveValue(HOJE)
  await mae.getByRole('button', { name: 'Criar fatura' }).click()
  await expect(mae.getByRole('heading', { name: /^Santander/ })).toBeVisible()
  await expect(mae.getByText('A soma bate com o total da fatura.')).toBeVisible()
  await expect(mae.getByText('Marcado igual à última vez. Confira.')).toHaveCount(1)
  await expect(mae.getByText('Faltam 2 compras de 3')).toBeVisible()

  await mae.getByRole('button', { name: 'Resto é de todos' }).click()
  await expect(mae.getByText('Tudo dividido e salvo')).toBeVisible()
  await mae.getByRole('button', { name: 'Desfazer' }).click()
  await expect(mae.getByText('Faltam 2 compras de 3')).toBeVisible()

  // Sem conexão, a divisão que não foi salva volta atrás e avisa.
  // Nem a releitura funciona: a tela não pode dizer que salvou.
  await dividir(mae, 'POSTO DE GASOLINA', 'Mãe')
  await dividir(mae, 'LOJA DE MOVEIS', 'Mãe')
  await expect(mae.getByText('Tudo dividido e salvo')).toBeVisible()
  await mae.route('**/127.0.0.1:8080/**', (rota) => rota.abort())
  await dividir(mae, 'POSTO DE GASOLINA', 'Irmã')
  await dividir(mae, 'POSTO DE GASOLINA', 'Mãe')
  await expect(mae.getByText(/A divisão não foi salva/).first()).toBeVisible({ timeout: 25_000 })
  await expect(mae.getByText('Esta lista pode estar desatualizada.')).toBeVisible({
    timeout: 25_000,
  })
  await expect(mae.getByRole('button', { name: 'Concluir fatura' })).toBeDisabled()
  const posto = mae.getByRole('group', { name: 'De quem é POSTO DE GASOLINA' })
  await expect(posto.getByRole('button', { name: 'Mãe' })).toHaveAttribute('aria-pressed', 'true')
  await expect(posto.getByRole('button', { name: 'Irmã' })).toHaveAttribute('aria-pressed', 'false')
  await mae.unroute('**/127.0.0.1:8080/**')
  await mae.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(mae.getByText('Tudo dividido e salvo')).toBeVisible({ timeout: 25_000 })

  // Toques ainda na fila enquanto outra compra é excluída: nenhuma divisão se perde.
  await mae.route('**/documents:commit*', async (rota) => {
    await new Promise((pronto) => setTimeout(pronto, 600))
    await rota.continue()
  })
  await dividir(mae, 'MERCADO CENTRAL', 'Mãe')
  await dividir(mae, 'POSTO DE GASOLINA', 'Todos')
  await mae.getByRole('button', { name: 'Editar LOJA DE MOVEIS' }).click()
  await mae.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click()
  await expect(mae.getByText('LOJA DE MOVEIS', { exact: true })).toBeHidden({ timeout: 15_000 })
  await expect(posto.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true')
  await mae.unroute('**/documents:commit*')
  await mae.getByRole('button', { name: 'Desfazer' }).last().click()
  await expect(mae.getByText('LOJA DE MOVEIS', { exact: true })).toBeVisible()
  await mae.reload()
  await expect(posto.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true')
  await expect(mae.getByText('Tudo dividido e salvo')).toBeVisible()

  await mae.getByRole('button', { name: 'Editar fatura' }).click()
  await mae.getByRole('button', { name: 'Excluir fatura' }).click()
  await mae.getByRole('button', { name: 'Excluir fatura e compras' }).click()
  await expect(mae.getByRole('link', { name: /^C6/ })).toBeVisible()
  await expect(mae.getByRole('link', { name: /^Santander/ })).toBeHidden()
})

test('caixinha: guardar, retirar e excluir', async ({ page }) => {
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '')
  await comecarCasa(page)
  await page.getByRole('link', { name: /Para consertos e imprevistos/ }).click()
  await expect(page.getByRole('button', { name: 'Retirar', exact: true })).toBeDisabled()

  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await page.getByRole('dialog').getByLabel('Valor (R$)').fill('200')
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()

  await page.getByRole('button', { name: 'Retirar', exact: true }).click()
  const folha = page.getByRole('dialog')
  await folha.getByLabel('Valor (R$)').fill('200,01')
  await folha.getByLabel('Para quê').fill('Conserto da pia')
  await folha.getByRole('button', { name: 'Retirar' }).click()
  await expect(folha.getByText(/A caixinha tem/)).toBeVisible()
  await folha.getByLabel('Valor (R$)').fill('80,50')
  await folha.getByRole('button', { name: 'Retirar' }).click()
  await expect(folha).toBeHidden()
  await expect(page.getByText('R$ 119,50')).toBeVisible()

  await page.getByRole('button', { name: 'Excluir Conserto da pia' }).click()
  await page.getByRole('button', { name: 'Excluir registro' }).click()
  await expect(page.getByRole('main').getByText('R$ 200,00', { exact: true })).toHaveCount(1)
})
