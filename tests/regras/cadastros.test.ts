import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

let ambiente: RulesTestEnvironment

beforeAll(async () => {
  const rules = readFileSync('firestore.rules', 'utf8')
  ambiente = await initializeTestEnvironment({ projectId: 'demo-cadastros', firestore: { rules } })
})
beforeEach(() => ambiente.clearFirestore())
afterAll(() => ambiente?.cleanup())

const DONO = 'dono-local'
const banco = (uid = DONO) => ambiente.authenticatedContext(uid).firestore()
const carimbos = () => ({ criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp() })

const conta = (mudancas: Record<string, unknown> = {}) => ({
  nome: 'Conta fictícia',
  tipo: 'corrente',
  moeda: 'BRL',
  saldoInicialCentavos: -1050,
  limiteCentavos: null,
  diaFechamento: null,
  diaVencimento: null,
  arquivada: false,
  ...carimbos(),
  ...mudancas,
})
const categoria = (mudancas: Record<string, unknown> = {}) => ({
  nome: 'Mercado',
  tipo: 'saida',
  icone: 'carrinho',
  cor: 'verde',
  arquivada: false,
  ...carimbos(),
  ...mudancas,
})

describe.each([
  ['contas', conta],
  ['categorias', categoria],
] as const)('%s', (colecao, novo) => {
  const caminho = `usuarios/${DONO}/${colecao}/x`

  it('o dono cria, lê e edita', async () => {
    const ref = doc(banco(), caminho)
    await assertSucceeds(setDoc(ref, novo()))
    await assertSucceeds(getDoc(ref))
    await assertSucceeds(updateDoc(ref, { arquivada: true, atualizadoEm: serverTimestamp() }))
  })

  it('outra pessoa e quem não entrou não leem nem gravam', async () => {
    const anonimo = ambiente.unauthenticatedContext().firestore()
    for (const db of [banco('intruso'), anonimo]) {
      await assertFails(getDoc(doc(db, caminho)))
      await assertFails(setDoc(doc(db, caminho), novo()))
    }
  })

  it.each([
    ['campo desconhecido', { admin: true }],
    ['nome vazio', { nome: '' }],
    ['nome só com espaços', { nome: '   ' }],
    ['nome com mais de 60 letras', { nome: 'x'.repeat(61) }],
    ['tipo inventado', { tipo: 'outro' }],
    ['arquivada que não é sim ou não', { arquivada: 'sim' }],
    ['data de criação inventada', { criadoEm: new Date(0) }],
  ])('recusa %s', async (_nome, mudancas) => {
    await assertFails(setDoc(doc(banco(), caminho), novo(mudancas)))
  })

  it('não deixa mudar a data de criação', async () => {
    const ref = doc(banco(), caminho)
    await setDoc(ref, novo())
    // No mesmo milissegundo a data seria igual, e a regra aceitaria com razão.
    await new Promise((pronto) => setTimeout(pronto, 20))
    await assertFails(updateDoc(ref, carimbos()))
  })
})

it.each([
  ['saldo quebrado', { saldoInicialCentavos: 10.5 }],
  ['saldo acima do limite', { saldoInicialCentavos: 100_000_000_000 }],
  ['moeda estrangeira', { moeda: 'USD' }],
  ['cartão sem dia de fechamento', { tipo: 'cartao' }],
])('conta: recusa %s', async (_nome, mudancas) => {
  await assertFails(setDoc(doc(banco(), `usuarios/${DONO}/contas/x`), conta(mudancas)))
})

describe('gravações do app', () => {
  const lancamento = (contaId: string, valorCentavos: number) => ({
    tipo: 'transferencia',
    valorCentavos,
    data: '2026-12-25',
    mes: '2026-12',
    descricao: 'Transferência',
    contaId,
    categoriaId: null,
    faturaMes: null,
    parcelamentoId: null,
    parcelaNumero: null,
    parcelaTotal: null,
    recorrenciaId: null,
    transferenciaId: 't',
    origem: 'manual',
    ocultoNasAnalises: false,
    ...carimbos(),
  })

  it('transferência: as duas pontas entram na mesma transação', async () => {
    const db = banco()
    const pasta = `usuarios/${DONO}/lancamentos`
    await assertSucceeds(
      runTransaction(db, async (t) => {
        await t.get(doc(db, `${pasta}/t_origem`))
        t.set(doc(db, `${pasta}/t_origem`), lancamento('a', -100))
        t.set(doc(db, `${pasta}/t_destino`), lancamento('b', 100))
      }),
    )
  })

  it('uma ponta inválida derruba as duas', async () => {
    const db = banco()
    const pasta = `usuarios/${DONO}/lancamentos`
    const lote = writeBatch(db)
    lote.set(doc(db, `${pasta}/t_origem`), lancamento('a', -100))
    lote.set(doc(db, `${pasta}/t_destino`), lancamento('b', 0))
    await assertFails(lote.commit())
  })
})
