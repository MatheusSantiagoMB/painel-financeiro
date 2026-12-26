import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  collection,
  deleteDoc,
  doc,
  getAggregateFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  sum,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

let ambiente: RulesTestEnvironment

beforeAll(async () => {
  const rules = readFileSync('firestore.rules', 'utf8')
  ambiente = await initializeTestEnvironment({ projectId: 'demo-casa', firestore: { rules } })
})
afterAll(() => ambiente?.cleanup())

const entrou = (uid: string, email: string, confirmado = true) =>
  ambiente.authenticatedContext(uid, { email, email_verified: confirmado }).firestore()
const dono = () => entrou('dono-local', 'dono@local.test')
const mae = () => entrou('uid-mae', 'mae@local.test')
const irma = () => entrou('uid-irma', 'irma@local.test')
const intruso = () => entrou('uid-intruso', 'intruso@local.test')

const carimbos = () => ({ criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp() })
const editado = (mudancas: Record<string, unknown>) => ({
  ...mudancas,
  atualizadoEm: serverTimestamp(),
})
const pessoa = (id: string, mudancas: Record<string, unknown> = {}) => ({
  pessoaId: id,
  nome: id,
  email: `${id}@local.test`,
  lanca: false,
  administra: false,
  ativa: true,
  ...carimbos(),
  ...mudancas,
})
const fatura = (mudancas: Record<string, unknown> = {}) => ({
  cartao: 'c6',
  mes: '2026-12',
  vencimento: '2026-12-10',
  totalInformadoCentavos: 10000,
  quemPagaId: 'mae',
  situacao: 'aberta',
  partes: null,
  recebidos: {},
  ...carimbos(),
  ...mudancas,
})
const item = (mudancas: Record<string, unknown> = {}) => ({
  data: '2026-12-01',
  descricao: 'Mercado fictício',
  valorCentavos: 10000,
  parcelaNumero: null,
  parcelaTotal: null,
  finalCartao: '1111',
  divisao: null,
  sugerida: false,
  ordem: 0,
  ...carimbos(),
  ...mudancas,
})
const movimento = (mudancas: Record<string, unknown> = {}) => ({
  valorCentavos: 5000,
  data: '2026-12-01',
  descricao: 'Guardado',
  pessoaId: 'irma',
  ...carimbos(),
  ...mudancas,
})

const PESSOAS = 'casas/casa/pessoas'
const FATURA = 'casas/casa/faturas/c6_2026-12'
const ITEM = `${FATURA}/itens/a`
const CAIXINHA = 'casas/casa/caixinha'

beforeEach(async () => {
  await ambiente.clearFirestore()
  await ambiente.withSecurityRulesDisabled(async (admin) => {
    const db = admin.firestore()
    await setDoc(doc(db, `${PESSOAS}/dono@local.test`), pessoa('dono', { administra: true }))
    await setDoc(doc(db, `${PESSOAS}/mae@local.test`), pessoa('mae', { lanca: true }))
    await setDoc(doc(db, `${PESSOAS}/irma@local.test`), pessoa('irma'))
    await setDoc(doc(db, FATURA), fatura())
    await setDoc(doc(db, ITEM), item())
    await setDoc(doc(db, `${CAIXINHA}/m`), movimento())
    await setDoc(doc(db, 'usuarios/dono-local/contas/x'), { nome: 'Segredo' })
  })
})

describe('quem entra', () => {
  it('as três pessoas leem tudo da casa', async () => {
    for (const db of [dono(), mae(), irma()]) {
      await assertSucceeds(getDocs(collection(db, PESSOAS)))
      await assertSucceeds(
        getDocs(query(collection(db, 'casas/casa/faturas'), orderBy('mes', 'desc'), limit(36))),
      )
      await assertSucceeds(getDocs(collection(db, `${FATURA}/itens`)))
      await assertSucceeds(
        getAggregateFromServer(collection(db, CAIXINHA), { saldo: sum('valorCentavos') }),
      )
    }
  })

  it('ninguém de fora lê, nem com o e-mail certo sem confirmar', async () => {
    const anonimo = ambiente.unauthenticatedContext().firestore()
    const falso = entrou('uid-falso', 'mae@local.test', false)
    const semEmail = ambiente.authenticatedContext('uid-x').firestore()
    for (const db of [intruso(), anonimo, falso, semEmail]) {
      for (const caminho of [`${PESSOAS}/mae@local.test`, FATURA, ITEM, `${CAIXINHA}/m`]) {
        await assertFails(getDoc(doc(db, caminho)))
      }
      await assertFails(setDoc(doc(db, `${CAIXINHA}/n`), movimento()))
    }
  })

  it('quem saiu da casa e nunca teve convite não lê mais nada', async () => {
    await assertSucceeds(
      updateDoc(doc(dono(), `${PESSOAS}/irma@local.test`), editado({ ativa: false })),
    )
    await assertFails(getDoc(doc(irma(), FATURA)))
    await assertFails(getDocs(collection(irma(), 'usuarios/uid-irma/contas')))
  })

  it('o painel individual é de cada um: nem quem lança nem quem criou a casa lê o do outro', async () => {
    await assertSucceeds(getDocs(collection(mae(), 'usuarios/uid-mae/contas')))
    await assertSucceeds(getDocs(collection(irma(), 'usuarios/uid-irma/lancamentos')))
    for (const db of [mae(), irma()]) {
      await assertFails(getDoc(doc(db, 'usuarios/dono-local/contas/x')))
      await assertFails(getDocs(collection(db, 'usuarios/dono-local/lancamentos')))
    }
    await assertFails(getDocs(collection(dono(), 'usuarios/uid-mae/contas')))
    await assertFails(getDocs(collection(intruso(), 'usuarios/uid-intruso/contas')))
  })
})

describe('pessoas', () => {
  it('só quem é liberado convida, muda papel ou remove', async () => {
    await assertSucceeds(setDoc(doc(dono(), `${PESSOAS}/nova@local.test`), pessoa('nova')))
    await assertSucceeds(deleteDoc(doc(dono(), `${PESSOAS}/nova@local.test`)))
    for (const db of [mae(), irma(), intruso()]) {
      await assertFails(setDoc(doc(db, `${PESSOAS}/nova@local.test`), pessoa('nova')))
      await assertFails(updateDoc(doc(db, `${PESSOAS}/irma@local.test`), editado({ lanca: true })))
      await assertFails(deleteDoc(doc(db, `${PESSOAS}/mae@local.test`)))
    }
    await assertFails(
      setDoc(doc(intruso(), `${PESSOAS}/intruso@local.test`), pessoa('intruso', { lanca: true })),
    )
  })

  it.each([
    ['e-mail diferente do convite', { email: 'outra@local.test' }],
    ['e-mail com maiúscula', { email: 'Nova@local.test' }],
    ['nome vazio', { nome: ' ' }],
    ['papel que não é sim ou não', { lanca: 'sim' }],
    ['campo desconhecido', { telefone: '1' }],
  ])('recusa %s', async (_nome, mudancas) => {
    const email =
      'email' in mudancas && mudancas.email === 'Nova@local.test'
        ? mudancas.email
        : 'nova@local.test'
    await assertFails(setDoc(doc(dono(), `${PESSOAS}/${email}`), pessoa('nova', mudancas)))
  })

  it('o pessoaId não muda', async () => {
    await assertFails(
      updateDoc(doc(dono(), `${PESSOAS}/irma@local.test`), editado({ pessoaId: 'mae' })),
    )
  })
})

describe('faturas', () => {
  it('só quem lança cria, divide, conclui e registra pagamento', async () => {
    await assertSucceeds(updateDoc(doc(mae(), ITEM), editado({ divisao: ['mae', 'irma'] })))
    await assertSucceeds(
      updateDoc(
        doc(mae(), FATURA),
        editado({ situacao: 'fechada', partes: { mae: 5000, irma: 5000 } }),
      ),
    )
    await assertSucceeds(updateDoc(doc(mae(), FATURA), editado({ recebidos: { irma: 5000 } })))

    for (const db of [dono(), irma(), intruso()]) {
      await assertFails(updateDoc(doc(db, ITEM), editado({ divisao: ['mae'] })))
      await assertFails(updateDoc(doc(db, FATURA), editado({ recebidos: { irma: 1 } })))
      await assertFails(
        setDoc(
          doc(db, 'casas/casa/faturas/c6_2027-01'),
          fatura({ mes: '2027-01', vencimento: '2027-01-10' }),
        ),
      )
      await assertFails(deleteDoc(doc(db, FATURA)))
    }
  })

  it('uma fatura com 300 itens entra e sai em uma transação só', async () => {
    const db = mae()
    const nova = 'casas/casa/faturas/santander_2026-12'
    const ids = Array.from({ length: 300 }, (_, i) => `${nova}/itens/i${i}`)
    await assertSucceeds(
      runTransaction(db, async (t) => {
        await Promise.all([nova, ...ids].map((caminho) => t.get(doc(db, caminho))))
        t.set(doc(db, nova), fatura({ cartao: 'santander' }))
        ids.forEach((caminho, ordem) => {
          t.set(doc(db, caminho), item({ ordem }))
        })
      }),
    )
    const lote = writeBatch(db)
    for (const caminho of [...ids, nova]) lote.delete(doc(db, caminho))
    await assertSucceeds(lote.commit())
  })

  it('concluída, a fatura não aceita mexer nos itens nem ser apagada, mesmo reaberta', async () => {
    const db = mae()
    await updateDoc(doc(db, FATURA), editado({ situacao: 'fechada', partes: { mae: 10000 } }))
    await assertFails(updateDoc(doc(db, ITEM), editado({ divisao: ['irma'] })))
    await assertFails(setDoc(doc(db, `${FATURA}/itens/b`), item()))
    await assertFails(deleteDoc(doc(db, ITEM)))
    await assertSucceeds(updateDoc(doc(db, FATURA), editado({ situacao: 'aberta' })))
    await assertSucceeds(updateDoc(doc(db, ITEM), editado({ divisao: ['irma'] })))
    await assertFails(updateDoc(doc(db, FATURA), editado({ partes: null })))
    await assertFails(deleteDoc(doc(db, FATURA)))
  })

  it.each([
    ['cartão desconhecido', { cartao: 'nubank' }],
    ['mês diferente do id', { mes: '2026-11', vencimento: '2026-11-10' }],
    ['vencimento fora do mês', { vencimento: '2027-01-10' }],
    ['total quebrado', { totalInformadoCentavos: 10.5 }],
    ['concluída sem as partes', { situacao: 'fechada' }],
    ['campo desconhecido', { nota: 'x' }],
  ])('fatura: recusa %s', async (_nome, mudancas) => {
    await assertFails(updateDoc(doc(mae(), FATURA), editado(mudancas)))
  })

  it.each([
    ['valor zero', { valorCentavos: 0 }],
    ['valor quebrado', { valorCentavos: 1.5 }],
    ['data inválida', { data: '2026-13-01' }],
    ['divisão vazia', { divisao: [] }],
    ['divisão que não é lista', { divisao: 'mae' }],
    ['parcela maior que o total', { parcelaNumero: 3, parcelaTotal: 2 }],
    ['campo desconhecido', { nota: 'x' }],
  ])('item: recusa %s', async (_nome, mudancas) => {
    await assertFails(setDoc(doc(mae(), `${FATURA}/itens/b`), item(mudancas)))
  })

  it('item sem fatura não entra', async () => {
    await assertFails(setDoc(doc(mae(), 'casas/casa/faturas/c6_2027-05/itens/a'), item()))
  })
})

describe('caixinha', () => {
  it('cada um registra o que é seu; quem lança registra por todos', async () => {
    await assertSucceeds(setDoc(doc(irma(), `${CAIXINHA}/n`), movimento({ valorCentavos: -100 })))
    await assertSucceeds(deleteDoc(doc(irma(), `${CAIXINHA}/n`)))
    await assertSucceeds(setDoc(doc(mae(), `${CAIXINHA}/n`), movimento()))
    await assertFails(setDoc(doc(irma(), `${CAIXINHA}/o`), movimento({ pessoaId: 'mae' })))
    await assertFails(updateDoc(doc(dono(), `${CAIXINHA}/m`), editado({ pessoaId: 'dono' })))
    await assertFails(updateDoc(doc(irma(), `${CAIXINHA}/m`), editado({ pessoaId: 'mae' })))
    await assertFails(deleteDoc(doc(dono(), `${CAIXINHA}/m`)))
  })

  it.each([
    ['valor zero', { valorCentavos: 0 }],
    ['valor quebrado', { valorCentavos: 0.5 }],
    ['sem descrição', { descricao: '' }],
    ['campo desconhecido', { nota: 'x' }],
  ])('recusa %s', async (_nome, mudancas) => {
    await assertFails(setDoc(doc(irma(), `${CAIXINHA}/n`), movimento(mudancas)))
  })
})

describe('preferência da casa no painel individual', () => {
  const caminho = 'usuarios/uid-mae/preferencias/casa'
  const preferencia = { contaId: 'c', categoriaId: 'moradia' }

  it('cada um grava e lê a sua', async () => {
    await assertSucceeds(setDoc(doc(mae(), caminho), { ...preferencia, ...carimbos() }))
    await assertSucceeds(getDoc(doc(mae(), caminho)))
    await assertFails(getDoc(doc(irma(), caminho)))
    await assertFails(setDoc(doc(irma(), caminho), { ...preferencia, ...carimbos() }))
  })
  it('recusa outro formato e outro nome', async () => {
    await assertFails(setDoc(doc(mae(), caminho), { ...preferencia, x: 1, ...carimbos() }))
    await assertFails(
      setDoc(doc(mae(), 'usuarios/uid-mae/preferencias/outra'), { ...preferencia, ...carimbos() }),
    )
  })
})

describe('despesas da casa', () => {
  const DESPESAS = 'casas/casa/despesas'
  const despesa = (lancadoPorId: string, mudancas: Record<string, unknown> = {}) => ({
    nome: 'Internet fictícia',
    valorCentavos: 15000,
    data: '2026-12-10',
    categoria: 'contas-da-casa',
    divisao: ['dono'],
    lancadoPorId,
    ...carimbos(),
    ...mudancas,
  })

  it('todos lançam no próprio nome, para qualquer um, e todos da casa leem', async () => {
    await assertSucceeds(setDoc(doc(mae(), `${DESPESAS}/a`), despesa('mae')))
    await assertSucceeds(
      setDoc(doc(irma(), `${DESPESAS}/b`), despesa('irma', { divisao: ['dono', 'mae'] })),
    )
    for (const db of [dono(), mae(), irma()]) {
      const recentes = query(collection(db, DESPESAS), where('data', '>=', '2026-10-01'))
      await assertSucceeds(getDocs(recentes))
    }
    await assertFails(setDoc(doc(irma(), `${DESPESAS}/c`), despesa('mae')))
  })

  it('só quem lançou ou cuida das faturas corrige, e o autor não muda', async () => {
    await assertSucceeds(setDoc(doc(dono(), `${DESPESAS}/a`), despesa('dono')))
    const alvo = `${DESPESAS}/a`
    await assertFails(updateDoc(doc(irma(), alvo), editado({ valorCentavos: 1 })))
    await assertFails(deleteDoc(doc(irma(), alvo)))
    await assertSucceeds(updateDoc(doc(dono(), alvo), editado({ valorCentavos: 100 })))
    await assertSucceeds(updateDoc(doc(mae(), alvo), editado({ divisao: ['irma'] })))
    await assertFails(updateDoc(doc(mae(), alvo), editado({ lancadoPorId: 'mae' })))
    await assertSucceeds(deleteDoc(doc(mae(), alvo)))
  })

  it('quem é de fora não lê nem lança', async () => {
    const anonimo = ambiente.unauthenticatedContext().firestore()
    for (const db of [intruso(), anonimo]) {
      await assertFails(getDocs(collection(db, DESPESAS)))
      await assertFails(setDoc(doc(db, `${DESPESAS}/x`), despesa('intruso')))
    }
  })

  it.each([
    ['valor zero', { valorCentavos: 0 }],
    ['valor negativo', { valorCentavos: -100 }],
    ['valor quebrado', { valorCentavos: 0.5 }],
    ['sem nome', { nome: '' }],
    ['data inválida', { data: '2026-02-30' }],
    ['ninguém paga', { divisao: [] }],
    ['a mesma pessoa duas vezes', { divisao: ['mae', 'mae'] }],
    ['campo desconhecido', { nota: 'x' }],
  ])('recusa %s', async (_nome, mudancas) => {
    await assertFails(setDoc(doc(mae(), `${DESPESAS}/x`), despesa('mae', mudancas)))
  })
})
