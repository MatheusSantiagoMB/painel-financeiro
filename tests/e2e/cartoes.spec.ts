import { expect, type Page, test } from '@playwright/test'
import { formatarMes, mesDaData, nomeDoMes, somarMesesAoMes } from '../../src/dominio/datas.ts'
import { criarPrimeiraConta, entrar, irPara, limparBanco, vigiarErros } from './apoio.ts'

test.beforeEach(limparBanco)

const folha = (page: Page) => page.getByRole('dialog')
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const mes = mesDaData(hoje)
const proximo = somarMesesAoMes(mes, 1)
const semRolagem = async (page: Page) =>
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true,
  )

/** Fecha no dia 1 e vence no dia 31: tudo que se compra neste mês vence no fim do mês que vem. */
async function criarCartao(page: Page, nome = 'Roxo') {
  await irPara(page, 'Contas')
  await page.getByRole('button', { name: 'Novo cartão' }).click()
  await folha(page).getByLabel('Nome do cartão').fill(nome)
  await folha(page).getByLabel('Dia que fecha').fill('1')
  await folha(page).getByLabel('Dia que vence').fill('31')
  await folha(page).getByLabel('Limite (opcional)').fill('1.000')
  await folha(page).getByRole('button', { name: 'Salvar cartão' }).click()
  await expect(folha(page)).toBeHidden()
}

const lancar = (page: Page) =>
  page.getByRole('button', { name: 'Lançar', exact: true }).filter({ visible: true }).click()

test('cartão: compra parcelada, fatura, pagamento e edição das parcelas', async ({ page }) => {
  const erros = vigiarErros(page)
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '1.000')
  await criarCartao(page)

  await lancar(page)
  await folha(page).getByLabel('Valor (R$)').fill('100')
  await folha(page).getByLabel('Categoria').selectOption({ label: 'Compras' })
  await folha(page).getByLabel('Conta').selectOption({ label: 'Roxo' })
  await folha(page).getByLabel('Em quantas vezes').fill('3')
  await expect(folha(page)).toContainText(/3x de R\$\s33,34/)
  await folha(page).getByLabel('Descrição (opcional)').fill('Tênis')
  await folha(page).getByRole('button', { name: 'Salvar gasto' }).click()
  await expect(folha(page)).toBeHidden()

  // No Início, o saldo da conta não mudou: só a fatura.
  await irPara(page, 'Início')
  const resumo = page.getByRole('navigation', { name: 'Resumo' })
  await expect(resumo.getByRole('link', { name: /Saldo das contas/ })).toContainText('R$ 1.000,00')
  await expect(resumo.getByRole('link', { name: /^Gastos de/ })).toContainText('R$ 33,34')
  await expect(resumo.getByRole('link', { name: /Patrimônio/ })).toContainText('R$ 966,66')
  const aPagar = page.getByRole('region', { name: `A pagar em ${nomeDoMes(proximo)}` })
  await expect(aPagar).toContainText(/Total\s*R\$\s33,34/)
  await page.getByRole('link', { name: /Fatura Roxo/ }).click()

  const fatura = page.getByRole('region', { name: /^Fatura de/ })
  await expect(page.getByText(formatarMes(proximo), { exact: true })).toBeVisible()
  await expect(fatura).toContainText(/R\$\s33,34/)
  await expect(fatura).toContainText('Aberta')
  await expect(page.getByRole('region', { name: 'Limite' })).toContainText(/R\$\s100,00 usados/)
  await semRolagem(page)

  // Pagar é transferência: o gasto do mês continua igual.
  await fatura.getByRole('button', { name: 'Registrar pagamento' }).click()
  await expect(folha(page).getByLabel('Valor (R$)')).toHaveValue('33,34')
  await folha(page).getByRole('button', { name: 'Salvar transferência' }).click()
  await expect(folha(page)).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Pagamentos' })).toBeVisible()
  await expect(fatura.getByRole('button', { name: 'Registrar pagamento' })).toBeHidden()
  await irPara(page, 'Início')
  await expect(resumo.getByRole('link', { name: /^Gastos de/ })).toContainText('R$ 33,34')
  await expect(resumo.getByRole('link', { name: /Saldo das contas/ })).toContainText('R$ 966,66')
  await expect(resumo.getByRole('link', { name: /Patrimônio/ })).toContainText('R$ 966,66')

  // Muda a segunda parcela e a seguinte; a primeira fica.
  await page.getByRole('link', { name: /Fatura Roxo/ }).click()
  await page.getByRole('button', { name: 'Próximo mês' }).click()
  await page.getByRole('button', { name: /Tênis/ }).click()
  await expect(folha(page)).toContainText('Parcela 2 de 3')
  await folha(page).getByLabel('Valor da parcela').fill('40')
  await folha(page).getByText('Esta e as próximas').click()
  await folha(page).getByRole('button', { name: 'Salvar gasto' }).click()
  await expect(folha(page)).toBeHidden()
  await expect(fatura).toContainText(/R\$\s40,00/)
  await page.getByRole('button', { name: 'Próximo mês' }).click()
  await expect(fatura).toContainText(/R\$\s40,00/)

  // Excluir todas, e desfazer.
  await page.getByRole('button', { name: /Tênis/ }).click()
  await folha(page).getByText('Todas', { exact: true }).click()
  await folha(page).getByRole('button', { name: 'Excluir' }).click()
  await expect(page.getByText('3 parcelas excluídas')).toBeVisible()
  await expect(fatura).toContainText('Aberta')
  await expect(page.getByRole('button', { name: /Tênis/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(page.getByRole('button', { name: /Tênis/ })).toHaveCount(1)
  expect(erros).toEqual([])
})

const csv = (linhas: string[]) => ({
  mimeType: 'text/csv',
  buffer: Buffer.from(['date,title,amount', ...linhas].join('\n')),
})

test('trazer a fatura do banco: separa o que é de outra pessoa e não duplica', async ({ page }) => {
  const erros = vigiarErros(page)
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '1.000')
  await criarCartao(page)
  await irPara(page, 'Te deve')
  await page.getByRole('button', { name: 'Adicionar pessoa' }).click()
  await folha(page).getByLabel('Nome').fill('Leo')
  await folha(page).getByRole('button', { name: 'Salvar pessoa' }).click()
  await expect(folha(page)).toBeHidden()

  await irPara(page, 'Cartões')
  await page.getByRole('link', { name: 'Trazer do banco' }).click()
  const arquivo = page.getByLabel('Arquivo do banco')
  await arquivo.setInputFiles({ name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('a;b') })
  await expect(page.getByRole('alert')).toContainText('Não reconheci este arquivo')

  const janeiro = {
    name: `Nubank_${proximo}-13.csv`,
    ...csv([
      `${mes}-01,Ifood Exemplo,"30,00"`,
      `${mes}-01,Loja do Leo - Parcela 1/2,"50,00"`,
      `${mes}-01,Ingresso Exemplo,"20,01"`,
      `${mes}-01,Pagamento recebido,"- 500,00"`,
    ]),
  }
  await arquivo.setInputFiles(janeiro)
  await expect(page.getByLabel('Fatura que vence em')).toHaveValue(proximo)
  await expect(page.getByLabel('Categoria de Ifood Exemplo')).toHaveValue('comer-fora')
  await page.getByLabel('De quem é Loja do Leo').selectOption({ label: 'De Leo' })
  await page.getByLabel('De quem é Ingresso Exemplo').selectOption({ label: 'Metade de Leo' })
  await semRolagem(page)
  await page.getByRole('button', { name: 'Trazer 3' }).click()

  const fatura = page.getByRole('region', { name: /^Fatura de/ })
  await expect(fatura).toContainText(/Sua parte da fatura\s*R\$\s40,01/)
  await expect(fatura).toContainText(/Leo: R\$\s60,00/)
  await expect(fatura).toContainText(/a fatura é de\s*R\$\s100,01/)

  // O mesmo arquivo de novo.
  await fatura.getByRole('link', { name: 'Trazer do banco' }).click()
  await arquivo.setInputFiles(janeiro)
  await expect(page.getByRole('button', { name: 'Nada novo para trazer' })).toBeDisabled()

  // A fatura seguinte traz a parcela 2, que já está anotada.
  const depois = somarMesesAoMes(proximo, 1)
  await arquivo.setInputFiles({
    name: `Nubank_${depois}-13.csv`,
    ...csv([`${proximo}-01,Loja do Leo - Parcela 2/2,"50,00"`, `${proximo}-02,Nova,"9,90"`]),
  })
  await expect(page.getByText('1 já está no app')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Trazer 1' })).toBeEnabled()

  await irPara(page, 'Te deve')
  const ficha = page.getByRole('article', { name: 'Leo' })
  await expect(ficha).toContainText(new RegExp(`Te deve em ${nomeDoMes(proximo)}\\s*R\\$\\s60,00`))
  await expect(ficha).toContainText(/R\$\s110,00 ao todo/)
  expect(erros).toEqual([])
})

test('extrato OFX: categoria sugerida, pagamento da fatura e o que parece repetido', async ({
  page,
}) => {
  const erros = vigiarErros(page)
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '1.000')
  await criarCartao(page)
  await lancar(page)
  await folha(page).getByLabel('Valor (R$)').fill('12,50')
  await folha(page).getByLabel('Categoria').selectOption({ label: 'Mercado' })
  await folha(page).getByRole('button', { name: 'Salvar gasto' }).click()
  await expect(folha(page)).toBeHidden()

  await irPara(page, 'Configurações')
  await page.getByRole('link', { name: 'Trazer do banco' }).click()
  await page.getByLabel('Conta ou cartão').selectOption({ label: 'Banco Azul' })
  const dia = hoje.replaceAll('-', '')
  const linha = (valor: string, id: string, memo: string) =>
    `<STMTTRN><DTPOSTED>${dia}<TRNAMT>${valor}<FITID>${id}<MEMO>${memo}</STMTTRN>`
  await page.getByLabel('Arquivo do banco').setInputFiles({
    name: 'extrato.ofx',
    mimeType: 'application/x-ofx',
    buffer: Buffer.from(
      `OFXHEADER:100\n<OFX>${linha('-12.50', 'a', 'Mercadinho')}${linha('-200.00', 'b', 'Pagamento de fatura')}${linha('-30.00', 'c', 'Farmacia')}</OFX>`,
    ),
  })
  await expect(page.getByText('parece repetido')).toHaveCount(1)
  await expect(page.getByRole('checkbox', { name: /Mercadinho/ })).not.toBeChecked()
  await expect(page.getByLabel('Categoria de Farmacia')).toHaveValue('saude')
  await page.getByRole('button', { name: 'Trazer 2' }).click()

  await expect(page.getByRole('button', { name: /Farmacia/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Pagamento de fatura/ })).toContainText(
    'De Banco Azul para Roxo',
  )
  await irPara(page, 'Início')
  const resumo = page.getByRole('navigation', { name: 'Resumo' })
  await expect(resumo.getByRole('link', { name: /^Gastos de/ })).toContainText('R$ 42,50')
  await expect(resumo.getByRole('link', { name: /Saldo das contas/ })).toContainText('R$ 757,50')
  expect(erros).toEqual([])
})

test('fatura dividida: o extrato registra só a parte do dono e o Pix de quem deve', async ({
  page,
}) => {
  const erros = vigiarErros(page)
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '1.000')
  await criarCartao(page)
  await criarCartao(page, 'Verde')
  await irPara(page, 'Te deve')
  await page.getByRole('button', { name: 'Adicionar pessoa' }).click()
  await folha(page).getByLabel('Nome').fill('Leo')
  await folha(page).getByRole('button', { name: 'Salvar pessoa' }).click()
  await expect(folha(page)).toBeHidden()

  // A fatura que fechou: 40 do dono e 60 de Leo.
  await irPara(page, 'Configurações')
  await page.getByRole('link', { name: 'Trazer do banco' }).click()
  await page.getByLabel('Conta ou cartão').selectOption({ label: 'Roxo' })
  const antes = somarMesesAoMes(mes, -1)
  const fechada = {
    name: `Nubank_${mes}-13.csv`,
    ...csv([`${antes}-10,Ifood Exemplo,"40,00"`, `${antes}-10,Loja do Leo,"60,00"`]),
  }
  await page.getByLabel('Arquivo do banco').setInputFiles(fechada)
  await page.getByLabel('De quem é Loja do Leo').selectOption({ label: 'De Leo' })
  await page.getByRole('button', { name: 'Trazer 2' }).click()
  const fatura = page.getByRole('region', { name: /^Fatura de/ })
  await expect(fatura).toContainText(/a fatura é de\s*R\$\s100,00/)

  // O mesmo arquivo em outro mês não entra.
  await fatura.getByRole('link', { name: 'Trazer do banco' }).click()
  await page.getByLabel('Arquivo do banco').setInputFiles(fechada)
  await expect(page.getByRole('button', { name: 'Nada novo para trazer' })).toBeVisible()
  await page.getByLabel('Fatura que vence em').selectOption(proximo)
  await expect(page.getByRole('alert')).toContainText(
    `Este arquivo já entrou na fatura de ${formatarMes(mes)}`,
  )

  await page.getByLabel('Conta ou cartão').selectOption({ label: 'Banco Azul' })
  const linha = (valor: string, id: string, memo: string) =>
    `<STMTTRN><DTPOSTED>${hoje.replaceAll('-', '')}<TRNAMT>${valor}<FITID>${id}<MEMO>${memo}</STMTTRN>`
  const extrato = {
    name: 'extrato.ofx',
    mimeType: 'application/x-ofx',
    buffer: Buffer.from(
      `<OFX>${linha('-100.00', 'a', 'Pagamento de fatura')}${linha('60.00', 'b', 'Pix de Leo')}</OFX>`,
    ),
  }
  await page.getByLabel('Arquivo do banco').setInputFiles(extrato)
  // Com dois cartões, o app pergunta qual, em vez de lançar como gasto.
  await expect(page.getByRole('alert')).toContainText('Falta escolher')
  await expect(page.getByRole('button', { name: 'Trazer 2' })).toBeDisabled()
  await page.getByLabel('Categoria de Pagamento de fatura').selectOption({ label: 'Roxo' })
  await expect(page.getByText(/Entra só a sua parte, R\$\s40,00/)).toBeVisible()
  await semRolagem(page)
  await page.getByRole('button', { name: 'Trazer 2' }).click()

  // A transferência que veio do extrato pode ser corrigida.
  await page.getByRole('button', { name: /Pagamento de fatura/ }).click()
  await folha(page).getByLabel('Descrição (opcional)').fill('Fatura do Roxo')
  await folha(page).getByRole('button', { name: 'Salvar transferência' }).click()
  await expect(folha(page)).toBeHidden()

  await irPara(page, 'Início')
  const resumo = page.getByRole('navigation', { name: 'Resumo' })
  await expect(resumo.getByRole('link', { name: /Saldo das contas/ })).toContainText('R$ 960,00')
  await expect(resumo.getByRole('link', { name: /^Gastos de/ })).toContainText('Entrou R$ 0,00')
  await expect(page.getByRole('link', { name: /Fatura Roxo/ })).toContainText('R$ 0,00')
  await irPara(page, 'Te deve')
  await expect(page.getByRole('article', { name: 'Leo' })).not.toContainText('ao todo')

  await irPara(page, 'Configurações')
  await page.getByRole('link', { name: 'Trazer do banco' }).click()
  await page.getByLabel('Conta ou cartão').selectOption({ label: 'Banco Azul' })
  await page.getByLabel('Arquivo do banco').setInputFiles(extrato)
  await expect(page.getByRole('button', { name: 'Nada novo para trazer' })).toBeDisabled()
  expect(erros).toEqual([])
})
