import { expect, type Page, test } from '@playwright/test'
import { z } from 'zod'
import { somarMesesAoMes } from '../../src/dominio/datas.ts'
import {
  abrirBloco,
  criarPrimeiraConta,
  entrar,
  irPara,
  limparBanco,
  minhasDespesas,
  resumoDoMes,
  vigiarErros,
} from './apoio.ts'

test.beforeEach(limparBanco)

const folha = (page: Page) => page.getByRole('dialog')
const secao = (page: Page, nome: string) => page.getByRole('region', { name: nome })
const semRolagemLateral = async (page: Page) =>
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true,
  )

async function gastar(page: Page, valor: string, categoria: string, descricao: string) {
  await page.getByRole('button', { name: 'Lançar', exact: true }).click()
  await folha(page).getByLabel('Valor (R$)').fill(valor)
  await folha(page).getByLabel('Categoria').selectOption({ label: categoria })
  await folha(page).getByLabel('Descrição').fill(descricao)
  await folha(page)
    .getByRole('button', { name: /^Salvar/ })
    .click()
  await expect(folha(page)).toBeHidden()
}

interface NovoFixo {
  entrada?: boolean
  nome: string
  valor: string
  categoria: string
  vezes?: string
}

/** Dia 1 já chegou em qualquer data em que o teste rodar. */
async function criarFixo(page: Page, f: NovoFixo) {
  await (f.entrada
    ? secao(page, 'Salário e outras entradas').getByRole('button', { name: 'Adicionar' })
    : page.getByRole('button', { name: 'Nova despesa fixa' })
  ).click()
  await folha(page).getByLabel('Nome').fill(f.nome)
  await folha(page).getByLabel('Valor (R$)').fill(f.valor)
  await folha(page)
    .getByLabel(/todo dia/)
    .selectOption('1')
  await folha(page).getByLabel('Categoria').selectOption({ label: f.categoria })
  if (f.vezes) await folha(page).getByLabel('Quantas vezes ainda').fill(f.vezes)
  await folha(page).getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(folha(page)).toBeHidden()
}

test('teto e fixos: só o variável gasta o teto, e o fixo entra uma vez só', async ({
  page,
}, info) => {
  const erros = vigiarErros(page)
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '5.000')
  await gastar(page, '124', 'Lazer', 'Cinema')
  await gastar(page, '80', 'Saúde', 'Remédio')

  await irPara(page, 'Plano')
  await secao(page, 'Gastos variáveis').getByRole('button', { name: 'Definir teto' }).click()
  await expect(folha(page).getByLabel('Lazer')).toBeChecked()
  await expect(folha(page).getByLabel('Saúde')).not.toBeChecked()
  await folha(page).getByLabel('Teto por mês').fill('1.000')
  await folha(page).getByRole('button', { name: 'Salvar teto' }).click()
  await expect(secao(page, 'Gastos variáveis')).toContainText(/Ainda pode gastar\s*R\$\s876,00/)
  await expect(secao(page, 'Gastos variáveis')).toContainText('(12%)')

  await irPara(page, 'Fixas')
  await criarFixo(page, { nome: 'Academia', valor: '99,99', categoria: 'Lazer' })
  await criarFixo(page, { nome: 'Curso', valor: '50', categoria: 'Educação', vezes: '1' })
  await criarFixo(page, { entrada: true, nome: 'Pagamento', valor: '3.000', categoria: 'Salário' })
  const fixos = secao(page, 'Todo mês')
  const academiaFixa = fixos.getByRole('button', { name: /Academia/ })
  await expect(academiaFixa).toBeHidden()
  await abrirBloco(page, 'Todo mês')
  await abrirBloco(page, 'Minhas parceladas')
  await expect(academiaFixa).toContainText('Dia 1, Lazer, Banco Azul')
  const parceladas = secao(page, 'Minhas parceladas')
  await expect(parceladas.getByRole('button', { name: /Curso/ })).toContainText('Terminou')
  await expect(fixos).toContainText('3% do que entra todo mês')
  await semRolagemLateral(page)
  await page.screenshot({ path: info.outputPath('fixas.png'), fullPage: true })

  // Entra 3.000. Sai 99,99 + 50 fixos e 204 variáveis.
  await irPara(page, 'Início')
  await expect(resumoDoMes(page)).toContainText(/Salário mensal\s*R\$\s3\.000,00/)
  await expect(resumoDoMes(page)).toContainText(/Disponível para gastar em \S+\s*R\$\s2\.646,01/)
  await expect(resumoDoMes(page)).toContainText(/R\$\s353,99 já comprometidos, 11%/)
  await expect(minhasDespesas(page)).toContainText(
    /Fixas\s*R\$\s99,99\s*Parceladas\s*R\$\s50,00\s*Variáveis\s*R\$\s204,00/,
  )
  await semRolagemLateral(page)

  await irPara(page, 'Plano')
  // O fixo é de Lazer, que conta no teto, mas fixo não gasta o teto.
  await expect(secao(page, 'Gastos variáveis')).toContainText(/R\$\s876,00/)
  await semRolagemLateral(page)
  await page.screenshot({ path: info.outputPath('plano.png'), fullPage: true })

  await page.reload()
  await irPara(page, 'Lançamentos')
  const academia = page.getByRole('button', { name: /Academia/ })
  await expect(academia).toHaveCount(1)
  await expect(academia).toContainText('−R$ 99,99')

  // Excluído pela pessoa, não volta ao abrir de novo.
  await academia.click()
  await folha(page).getByRole('button', { name: 'Excluir' }).click()
  // A folha só fecha depois que o banco confirma.
  await expect(folha(page)).toBeHidden()
  await expect(academia).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: /Pagamento/ })).toBeVisible()
  await expect(academia).toHaveCount(0)

  await gastar(page, '700', 'Compras', 'Tênis')
  await gastar(page, '200', 'Compras', 'Presente')
  await irPara(page, 'Plano')
  await expect(secao(page, 'Gastos variáveis')).toContainText(/Passou do teto em\s*R\$\s24,00/)
  await expect(secao(page, 'Gastos variáveis').getByRole('status')).toHaveText(
    'O teto do mês foi ultrapassado.',
  )
  await page.screenshot({ path: info.outputPath('estourado.png'), fullPage: true })

  await irPara(page, 'Fixas')
  // Pausar, reativar e excluir o fixo não lançam de novo.
  await abrirBloco(page, 'Todo mês')
  await fixos.getByRole('button', { name: /Academia/ }).click()
  await folha(page).getByRole('button', { name: 'Desativar' }).click()
  await expect(fixos.getByRole('button', { name: /Academia/ })).toContainText('Inativa')
  await fixos.getByRole('button', { name: /Academia/ }).click()
  await folha(page).getByRole('button', { name: 'Ativar', exact: true }).click()
  await expect(academiaFixa).not.toContainText('Inativa')
  await fixos.getByRole('button', { name: /Academia/ }).click()
  await folha(page).getByRole('button', { name: 'Excluir' }).click()
  await folha(page).getByRole('button', { name: 'Confirmar exclusão' }).click()
  await expect(fixos.getByRole('button', { name: /Academia/ })).toHaveCount(0)
  expect(erros).toEqual([])
})

/** Só no emulador: apaga o lançamento e devolve o fixo ao mês anterior. */
async function desfazerLancamentoDoFixo() {
  const base =
    'http://127.0.0.1:8080/v1/projects/demo-financeiro/databases/(default)/documents/usuarios/dono-local'
  const headers = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }
  const resposta: unknown = await (await fetch(`${base}/recorrencias`, { headers })).json()
  const { documents } = z
    .object({
      documents: z.tuple([
        z.object({
          name: z.string(),
          fields: z.object({ geradoAte: z.object({ stringValue: z.string() }) }),
        }),
      ]),
    })
    .parse(resposta)
  const id = documents[0].name.split('/').at(-1)
  const mes = documents[0].fields.geradoAte.stringValue
  const apagou = await fetch(`${base}/lancamentos/rec_${id}_${mes}`, { method: 'DELETE', headers })
  const voltou = await fetch(`${base}/recorrencias/${id}?updateMask.fieldPaths=geradoAte`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ fields: { geradoAte: { stringValue: somarMesesAoMes(mes, -1) } } }),
  })
  expect(apagou.ok && voltou.ok).toBe(true)
}

test('dois aparelhos abertos ao mesmo tempo não duplicam o fixo', async ({ page, browser }) => {
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '100')
  await irPara(page, 'Fixas')
  await criarFixo(page, { nome: 'Internet fictícia', valor: '70', categoria: 'Moradia' })
  await expect(secao(page, 'Todo mês')).toContainText('Internet fictícia')
  const outro = await (await browser.newContext({ locale: 'pt-BR' })).newPage()
  await outro.goto('http://localhost:5175')
  await outro.getByRole('button', { name: 'Entrar como usuário local' }).click()
  await irPara(outro, 'Lançamentos')
  await expect(outro.getByRole('button', { name: /Internet fictícia/ })).toHaveCount(1)
  // Volta o fixo para antes do lançamento e abre os dois aparelhos juntos.
  await desfazerLancamentoDoFixo()
  await Promise.all([page.reload(), outro.reload()])
  for (const tela of [page, outro]) {
    await tela.goto('http://localhost:5175/#/lancamentos')
    await expect(tela.getByRole('button', { name: /Internet fictícia/ })).toHaveCount(1)
  }
  await outro.context().close()
})

test('meta: criar, guardar, retirar, ver o histórico e excluir', async ({ page }, info) => {
  const erros = vigiarErros(page)
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '100')
  await irPara(page, 'Plano')
  await page.getByRole('button', { name: 'Criar meta' }).click()
  await folha(page).getByLabel('Nome').fill('Viagem')
  await folha(page).getByLabel('Quanto quer juntar').fill('1.000')
  const ano = new Date().getFullYear() + 1
  await folha(page).getByLabel('Até quando').fill(`${ano}-12`)
  await folha(page).getByRole('button', { name: 'Salvar meta' }).click()

  const meta = page.getByRole('article', { name: 'Viagem' })
  await expect(meta.getByRole('button', { name: 'Retirar' })).toBeDisabled()
  await meta.getByRole('button', { name: 'Depositar' }).click()
  await folha(page).getByLabel('Valor (R$)').fill('250')
  await folha(page).getByRole('button', { name: 'Depositar' }).click()
  await expect(meta).toContainText('(25%)')
  await expect(meta).toContainText(/Faltam\s*R\$\s750,00:.*por mês até dezembro de/)

  await meta.getByRole('button', { name: 'Retirar' }).click()
  await folha(page).getByLabel('Valor (R$)').fill('300')
  await folha(page).getByRole('button', { name: 'Retirar' }).click()
  await expect(folha(page)).toContainText(/Há R\$\s250,00/)
  await folha(page).getByLabel('Valor (R$)').fill('50')
  await folha(page).getByRole('button', { name: 'Retirar' }).click()
  await expect(meta).toContainText('(20%)')
  await meta.getByText('Histórico').click()
  await expect(meta.getByRole('listitem')).toHaveCount(2)
  await semRolagemLateral(page)
  await page.screenshot({ path: info.outputPath('meta.png'), fullPage: true })

  // O saldo da conta não muda: a meta é só uma anotação.
  await irPara(page, 'Contas')
  await expect(page.getByRole('button', { name: /Banco Azul/ })).toContainText('R$ 100,00')
  await irPara(page, 'Plano')
  await meta.getByRole('button', { name: 'Editar' }).click()
  await folha(page).getByRole('button', { name: 'Excluir meta' }).click()
  await folha(page)
    .getByRole('button', { name: /^Confirmar/ })
    .click()
  await expect(page.getByRole('button', { name: 'Criar meta' })).toBeVisible()
  expect(erros).toEqual([])
})

/** O servidor grava, a resposta se perde e a conexão cai em seguida. */
async function perderResposta(page: Page) {
  let caiu = false
  await page.route('**/127.0.0.1:8080/**', async (rota) => {
    if (!caiu && rota.request().url().includes(':commit')) {
      caiu = true
      await rota.fetch()
    } else if (!caiu) return rota.continue()
    await rota.abort()
  })
  return () => page.unroute('**/127.0.0.1:8080/**')
}

test('resposta perdida ao guardar na meta: a folha fica aberta e repetir não duplica', async ({
  page,
}) => {
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '')
  await irPara(page, 'Plano')
  await page.getByRole('button', { name: 'Criar meta' }).click()
  await folha(page).getByLabel('Nome').fill('Viagem')
  await folha(page).getByLabel('Quanto quer juntar').fill('1.000')
  await folha(page).getByRole('button', { name: 'Salvar meta' }).click()
  const meta = page.getByRole('article', { name: 'Viagem' })
  await meta.getByRole('button', { name: 'Depositar' }).click()
  await folha(page).getByLabel('Valor (R$)').fill('500')

  const voltar = await perderResposta(page)
  await folha(page).getByRole('button', { name: 'Depositar' }).click()
  await expect(folha(page).getByRole('alert')).toContainText('Não consegui confirmar', {
    timeout: 25_000,
  })
  // A releitura também falhou. O cartão continua na tela, com o aviso, e a folha também.
  await expect(page.getByText('Estes valores podem estar desatualizados.').first()).toBeAttached({
    timeout: 15_000,
  })
  await expect(folha(page).getByLabel('Valor (R$)')).toHaveValue('500')

  await voltar()
  await folha(page).getByRole('button', { name: 'Depositar' }).click()
  await expect(folha(page)).toBeHidden({ timeout: 25_000 })
  await expect(meta).toContainText('(50%)')
})

test('resposta perdida ao criar um fixo: o lançamento fica com o valor corrigido', async ({
  page,
}) => {
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '')
  await irPara(page, 'Fixas')
  await page.getByRole('button', { name: 'Nova despesa fixa' }).click()
  await folha(page).getByLabel('Nome').fill('Academia')
  await folha(page).getByLabel('Valor (R$)').fill('500')
  await folha(page).getByLabel('Vence todo dia').selectOption('1')
  await folha(page).getByLabel('Categoria').selectOption({ label: 'Lazer' })
  const voltar = await perderResposta(page)
  await folha(page).getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(folha(page).getByRole('alert')).toBeVisible({ timeout: 25_000 })
  await voltar()

  // Outro aparelho abre o app e lança com o valor antigo.
  const outro = await page.context().newPage()
  await outro.goto('/#/lancamentos')
  await expect(outro.getByRole('button', { name: /Academia/ })).toContainText('−R$ 500,00')
  await outro.close()

  await folha(page).getByLabel('Valor (R$)').fill('50')
  await folha(page).getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(folha(page)).toBeHidden({ timeout: 25_000 })
  await irPara(page, 'Lançamentos')
  await expect(page.getByRole('button', { name: /Academia/ })).toHaveCount(1)
  await expect(page.getByRole('button', { name: /Academia/ })).toContainText('−R$ 50,00')
})

test('reserva: meta, depósito que sai do mês e o que já existia, que não sai', async ({ page }) => {
  const erros = vigiarErros(page)
  await entrar(page)
  await criarPrimeiraConta(page, 'Banco Azul', '100')
  await irPara(page, 'Início')
  await resumoDoMes(page).getByRole('link', { name: 'Cadastrar salário' }).click()
  await folha(page).getByLabel('Valor (R$)').fill('5.000')
  await folha(page).getByLabel('Cai todo dia').selectOption('31')
  await folha(page).getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(folha(page)).toBeHidden()

  await irPara(page, 'Reserva')
  await page.getByRole('button', { name: 'Definir a meta' }).click()
  await folha(page).getByLabel('Quanto quer juntar').fill('10.000')
  await folha(page).getByRole('button', { name: 'Salvar meta' }).click()
  const reserva = page.getByRole('article', { name: 'Reserva de emergência' })
  const depositar = async (valor: string, doMes: boolean) => {
    await reserva.getByRole('button', { name: 'Depositar' }).click()
    const caixa = folha(page).getByLabel('Tirar do que tenho para gastar no mês')
    await expect(caixa).toBeChecked({ checked: doMes })
    await folha(page).getByLabel('Valor (R$)').fill(valor)
    await folha(page).getByRole('button', { name: 'Depositar' }).click()
    await expect(folha(page)).toBeHidden()
  }
  await depositar('2.500', false)
  await expect(reserva).toContainText('(25%)')
  await depositar('500', true)
  await expect(reserva).toContainText('(30%)')
  await semRolagemLateral(page)

  await irPara(page, 'Início')
  await expect(resumoDoMes(page)).toContainText(/Disponível para gastar em \S+\s*R\$\s4\.500,00/)
  await expect(resumoDoMes(page)).toContainText(/Inclui R\$\s500,00 para a\s+reserva/)
  await expect(page.getByRole('main').getByRole('link', { name: /Reserva/ })).toContainText('30%')
  expect(erros).toEqual([])
})
