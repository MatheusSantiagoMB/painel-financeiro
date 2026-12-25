import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

const DONO = 'dono'
const OUTRO_LIBERADO = 'outro'
const INTRUSO = 'intruso'

let ambiente: RulesTestEnvironment

beforeAll(async () => {
  // Troca a lista real de liberados por usuários de teste, sem mexer no resto das regras.
  const lista = /function liberados\(\) \{\s*return \[[^\]]*\];/
  const original = readFileSync('firestore.rules', 'utf8')
  if (!lista.test(original)) throw new Error('Não achei a função liberados() em firestore.rules')
  const rules = original.replace(
    lista,
    `function liberados() { return ['${DONO}', '${OUTRO_LIBERADO}'];`,
  )
  ambiente = await initializeTestEnvironment({ projectId: 'demo-financeiro', firestore: { rules } })
})
beforeEach(() => ambiente.clearFirestore())
afterAll(() => ambiente?.cleanup())

const banco = (uid: string) => ambiente.authenticatedContext(uid).firestore()
const caminho = (uid: string, id = 'l1') => `usuarios/${uid}/lancamentos/${id}`

const lancamento = (mudancas: Record<string, unknown> = {}) => ({
  tipo: 'saida',
  valorCentavos: -2590,
  data: '2026-12-25',
  mes: '2026-12',
  descricao: 'Mercado',
  contaId: 'c1',
  categoriaId: 'mercado',
  faturaMes: null,
  parcelamentoId: null,
  parcelaNumero: null,
  parcelaTotal: null,
  recorrenciaId: null,
  transferenciaId: null,
  origem: 'manual',
  ocultoNasAnalises: false,
  criadoEm: serverTimestamp(),
  atualizadoEm: serverTimestamp(),
  ...mudancas,
})

describe('acesso', () => {
  it('o dono grava e lê os próprios dados', async () => {
    await assertSucceeds(setDoc(doc(banco(DONO), caminho(DONO)), lancamento()))
    await assertSucceeds(getDoc(doc(banco(DONO), caminho(DONO))))
  })

  it('quem não fez login não lê nada', async () => {
    const db = ambiente.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(db, caminho(DONO))))
  })

  it('uma pessoa liberada não acessa os dados de outra', async () => {
    await assertFails(getDocs(collection(banco(OUTRO_LIBERADO), `usuarios/${DONO}/lancamentos`)))
    await assertFails(setDoc(doc(banco(OUTRO_LIBERADO), caminho(DONO)), lancamento()))
  })

  it('quem fez login mas não está na lista não grava nem no próprio espaço', async () => {
    await assertFails(setDoc(doc(banco(INTRUSO), caminho(INTRUSO)), lancamento()))
  })

  it('coleção sem regra é negada', async () => {
    await assertFails(setDoc(doc(banco(DONO), `usuarios/${DONO}/qualquer/x`), { a: 1 }))
  })
})

describe('validação do lançamento', () => {
  it.each(['2026-01-31', '2026-04-30', '2028-02-29', '2026-12-01', '2026-10-10'])(
    'aceita %s',
    async (data) => {
      const novo = lancamento({ data, mes: data.slice(0, 7) })
      await assertSucceeds(setDoc(doc(banco(DONO), caminho(DONO)), novo))
    },
  )

  const recusados: [string, Record<string, unknown>][] = [
    ['valor quebrado (não é centavo inteiro)', { valorCentavos: -25.9 }],
    ['saída com valor positivo', { valorCentavos: 2590 }],
    ['valor zero', { valorCentavos: 0 }],
    ['mês diferente da data', { mes: '2026-11' }],
    ['data em formato brasileiro', { data: '25/12/2026' }],
    ['descrição vazia', { descricao: '' }],
    ['descrição com mais de 140 caracteres', { descricao: 'x'.repeat(141) }],
    ['transferência sem par', { tipo: 'transferencia' }],
    ['parcela maior que o total', { parcelaNumero: 4, parcelaTotal: 3 }],
    ['total de parcelas sem o número', { parcelaTotal: 3 }],
    ['dia que não existe', { data: '2026-02-31', mes: '2026-02' }],
    ['31 em mês de 30 dias', { data: '2026-11-31', mes: '2026-11' }],
    ['campo desconhecido', { admin: true }],
    ['data de criação inventada', { criadoEm: new Date(0) }],
  ]
  it.each(recusados)('recusa %s', async (_nome, mudancas) => {
    await assertFails(setDoc(doc(banco(DONO), caminho(DONO)), lancamento(mudancas)))
  })
})
