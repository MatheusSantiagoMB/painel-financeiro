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
  getDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

// Duas famílias: a do dono ('casa': dono e mãe) e a da vizinha ('uid-vizinha': vizinha e filho).
// O amigo só tem o painel individual.
let ambiente: RulesTestEnvironment

beforeAll(async () => {
  const rules = readFileSync('firestore.rules', 'utf8')
  ambiente = await initializeTestEnvironment({ projectId: 'demo-acessos', firestore: { rules } })
})
afterAll(() => ambiente?.cleanup())

const entrou = (uid: string, nome: string, confirmado = true) =>
  ambiente
    .authenticatedContext(uid, { email: `${nome}@local.test`, email_verified: confirmado })
    .firestore()
const dono = () => entrou('dono-local', 'dono')
const mae = () => entrou('uid-mae', 'mae')
const vizinha = () => entrou('uid-vizinha', 'vizinha')
const filho = () => entrou('uid-filho', 'filho')
const amigo = () => entrou('uid-amigo', 'amigo')
const intruso = () => entrou('uid-intruso', 'intruso')

const carimbos = () => ({ criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp() })
const editado = (mudancas: Record<string, unknown>) => ({
  ...mudancas,
  atualizadoEm: serverTimestamp(),
})
const acesso = (nome: string, mudancas: Record<string, unknown> = {}) => ({
  nome,
  email: `${nome}@local.test`,
  casaId: null,
  ativo: true,
  ...carimbos(),
  ...mudancas,
})
const pessoa = (nome: string, mudancas: Record<string, unknown> = {}) => ({
  pessoaId: nome,
  nome,
  email: `${nome}@local.test`,
  lanca: false,
  administra: false,
  ativa: true,
  ...carimbos(),
  ...mudancas,
})
const despesa = (lancadoPorId: string) => ({
  nome: 'Internet fictícia',
  valorCentavos: 15000,
  data: '2026-12-10',
  categoria: 'moradia',
  divisao: [lancadoPorId],
  lancadoPorId,
  ...carimbos(),
})
const convite = (nome: string) => `acessos/${nome}@local.test`
const na = (casaId: string, nome: string) => `casas/${casaId}/pessoas/${nome}@local.test`
const DELA = 'uid-vizinha'

beforeEach(async () => {
  await ambiente.clearFirestore()
  await ambiente.withSecurityRulesDisabled(async (admin) => {
    const db = admin.firestore()
    await setDoc(doc(db, na('casa', 'dono')), pessoa('dono', { administra: true }))
    await setDoc(doc(db, na('casa', 'mae')), pessoa('mae', { lanca: true }))
    await setDoc(doc(db, 'casas/casa/despesas/d'), despesa('mae'))
    await setDoc(doc(db, na(DELA, 'vizinha')), pessoa('vizinha', { administra: true }))
    await setDoc(doc(db, na(DELA, 'filho')), pessoa('filho'))
    await setDoc(doc(db, `casas/${DELA}/despesas/d`), despesa('vizinha'))
    await setDoc(doc(db, convite('vizinha')), acesso('vizinha', { casaId: DELA }))
    await setDoc(doc(db, convite('filho')), acesso('filho', { casaId: DELA }))
    await setDoc(doc(db, convite('amigo')), acesso('amigo'))
  })
})

describe('cada casa é fechada para as outras', () => {
  const COLECOES = ['pessoas', 'faturas', 'despesas', 'caixinha']

  it('quem é da casa lê a sua', async () => {
    for (const [db, casa] of [
      [dono(), 'casa'],
      [mae(), 'casa'],
      [vizinha(), DELA],
      [filho(), DELA],
    ] as const) {
      for (const nome of COLECOES)
        await assertSucceeds(getDocs(collection(db, `casas/${casa}/${nome}`)))
    }
  })

  it('ninguém lê nem grava na de outra família, nem o dono do app', async () => {
    const semLogin = ambiente.unauthenticatedContext().firestore()
    for (const [db, casa] of [
      [vizinha(), 'casa'],
      [filho(), 'casa'],
      [amigo(), 'casa'],
      [intruso(), 'casa'],
      [semLogin, 'casa'],
      [dono(), DELA],
      [mae(), DELA],
      [amigo(), DELA],
      [intruso(), DELA],
      [semLogin, DELA],
    ] as const) {
      for (const nome of COLECOES)
        await assertFails(getDocs(collection(db, `casas/${casa}/${nome}`)))
      await assertFails(getDoc(doc(db, `casas/${casa}/despesas/d`)))
      await assertFails(setDoc(doc(db, `casas/${casa}/despesas/n`), despesa('mae')))
      await assertFails(deleteDoc(doc(db, `casas/${casa}/despesas/d`)))
      await assertFails(setDoc(doc(db, na(casa, 'novo')), pessoa('novo')))
    }
  })

  it('na casa nova valem os mesmos papéis', async () => {
    await assertSucceeds(setDoc(doc(filho(), `casas/${DELA}/despesas/n`), despesa('filho')))
    await assertFails(setDoc(doc(filho(), `casas/${DELA}/despesas/o`), despesa('vizinha')))
    await assertFails(deleteDoc(doc(filho(), `casas/${DELA}/despesas/d`)))
  })
})

describe('painel individual', () => {
  it('quem tem convite abre o seu, e só o seu', async () => {
    await assertSucceeds(getDocs(collection(amigo(), 'usuarios/uid-amigo/contas')))
    await assertSucceeds(getDocs(collection(filho(), 'usuarios/uid-filho/contas')))
    await assertFails(getDocs(collection(amigo(), 'usuarios/uid-filho/contas')))
    await assertFails(getDocs(collection(vizinha(), 'usuarios/uid-filho/contas')))
    await assertFails(getDocs(collection(dono(), 'usuarios/uid-amigo/contas')))
    await assertFails(getDocs(collection(intruso(), 'usuarios/uid-intruso/contas')))
    await assertFails(
      getDocs(collection(entrou('uid-amigo', 'amigo', false), 'usuarios/uid-amigo/contas')),
    )
  })

  it('bloqueada, a pessoa perde o painel e a casa, e não se libera', async () => {
    await assertSucceeds(updateDoc(doc(dono(), convite('vizinha')), editado({ ativo: false })))
    await assertFails(getDocs(collection(vizinha(), 'usuarios/uid-vizinha/contas')))
    await assertFails(getDocs(collection(vizinha(), `casas/${DELA}/despesas`)))
    await assertFails(getDocs(collection(vizinha(), `casas/${DELA}/pessoas`)))
    await assertFails(updateDoc(doc(vizinha(), convite('vizinha')), editado({ ativo: true })))
    await assertFails(setDoc(doc(vizinha(), convite('novo')), acesso('novo', { casaId: DELA })))
    await assertFails(deleteDoc(doc(vizinha(), convite('vizinha'))))
    // O filho não foi bloqueado.
    await assertSucceeds(getDocs(collection(filho(), `casas/${DELA}/despesas`)))
  })
})

describe('convites do app', () => {
  it('só o dono convida para o painel individual, vê a lista e bloqueia', async () => {
    await assertSucceeds(setDoc(doc(dono(), convite('novo')), acesso('novo')))
    await assertSucceeds(getDocs(collection(dono(), 'acessos')))
    await assertSucceeds(updateDoc(doc(dono(), convite('filho')), editado({ ativo: false })))
    await assertFails(deleteDoc(doc(dono(), convite('novo'))))
    for (const db of [mae(), vizinha(), filho(), amigo(), intruso()]) {
      await assertFails(setDoc(doc(db, convite('outro')), acesso('outro')))
      await assertFails(getDocs(collection(db, 'acessos')))
      await assertFails(updateDoc(doc(db, convite('amigo')), editado({ ativo: false })))
    }
    await assertFails(setDoc(doc(intruso(), convite('intruso')), acesso('intruso')))
  })

  it('cada um lê o próprio convite, mesmo quando ele não existe', async () => {
    await assertSucceeds(getDoc(doc(amigo(), convite('amigo'))))
    await assertSucceeds(getDoc(doc(mae(), convite('mae'))))
    await assertFails(getDoc(doc(amigo(), convite('filho'))))
  })

  it.each([
    ['campo desconhecido', { nota: 'x' }],
    ['nome vazio', { nome: ' ' }],
    ['e-mail diferente do id', { email: 'outro@local.test' }],
    ['ativo que não é sim ou não', { ativo: 'sim' }],
    ['casa que não é texto', { casaId: 1 }],
    ['casa de outra família', { casaId: 'uid-vizinha' }],
  ])('recusa %s', async (_nome, mudancas) => {
    await assertFails(setDoc(doc(dono(), convite('novo')), acesso('novo', mudancas)))
  })
})

describe('criar a própria casa', () => {
  it('quem não tem casa cria a sua, com o próprio UID, e vira quem administra', async () => {
    const db = amigo()
    await assertSucceeds(getDocs(collection(db, 'casas/uid-amigo/pessoas')))
    await assertSucceeds(
      runTransaction(db, async (t) => {
        await t.get(doc(db, convite('amigo')))
        await t.get(doc(db, na('uid-amigo', 'amigo')))
        t.set(doc(db, na('uid-amigo', 'amigo')), pessoa('amigo', { administra: true, lanca: true }))
        t.update(doc(db, convite('amigo')), editado({ casaId: 'uid-amigo' }))
      }),
    )
    await assertSucceeds(setDoc(doc(db, 'casas/uid-amigo/despesas/a'), despesa('amigo')))
  })

  it('ninguém assume a casa de outra pessoa nem entra nela sozinho', async () => {
    const eu = pessoa('amigo', { administra: true })
    for (const casa of ['casa', DELA, 'inventada']) {
      await assertFails(setDoc(doc(amigo(), na(casa, 'amigo')), eu))
      await assertFails(updateDoc(doc(amigo(), convite('amigo')), editado({ casaId: casa })))
    }
    await assertFails(setDoc(doc(amigo(), na('uid-amigo', 'novo')), pessoa('novo')))
    await assertFails(
      setDoc(doc(intruso(), na('uid-intruso', 'intruso')), pessoa('intruso', { administra: true })),
    )
  })

  it('quem está em uma casa não troca de casa sozinho', async () => {
    await assertFails(updateDoc(doc(filho(), convite('filho')), editado({ casaId: 'uid-filho' })))
    await assertFails(updateDoc(doc(filho(), convite('filho')), editado({ casaId: null })))
  })
})

describe('convidar para a própria casa', () => {
  it('quem administra convida gente nova e quem ainda não tem casa', async () => {
    const db = vizinha()
    await assertSucceeds(getDoc(doc(db, convite('novo'))))
    await assertSucceeds(setDoc(doc(db, na(DELA, 'novo')), pessoa('novo')))
    await assertSucceeds(setDoc(doc(db, convite('novo')), acesso('novo', { casaId: DELA })))
    await assertSucceeds(getDoc(doc(db, convite('amigo'))))
    await assertSucceeds(updateDoc(doc(db, convite('amigo')), editado({ casaId: DELA })))
  })

  it('não leva quem já é de outra casa, nem fica sabendo dela', async () => {
    const db = vizinha()
    await assertFails(setDoc(doc(db, convite('mae')), acesso('mae', { casaId: DELA })))
    await assertFails(setDoc(doc(db, convite('dono')), acesso('dono', { casaId: DELA })))
    await assertSucceeds(setDoc(doc(dono(), convite('mae')), acesso('mae', { casaId: 'casa' })))
    await assertFails(getDoc(doc(db, convite('mae'))))
    await assertFails(updateDoc(doc(db, convite('mae')), editado({ casaId: DELA })))
    // Nem o dono tira alguém da casa de outra família.
    await assertFails(updateDoc(doc(dono(), convite('filho')), editado({ casaId: 'casa' })))
  })

  it('tirar da casa deixa a pessoa com o painel dela', async () => {
    const db = vizinha()
    await assertSucceeds(updateDoc(doc(db, na(DELA, 'filho')), editado({ ativa: false })))
    await assertSucceeds(updateDoc(doc(db, convite('filho')), editado({ casaId: null })))
    await assertFails(getDocs(collection(filho(), `casas/${DELA}/despesas`)))
    await assertSucceeds(getDocs(collection(filho(), 'usuarios/uid-filho/contas')))
  })

  it('quem não administra não convida, e ninguém cria outro administrador', async () => {
    await assertFails(setDoc(doc(filho(), na(DELA, 'novo')), pessoa('novo')))
    await assertFails(setDoc(doc(filho(), convite('novo')), acesso('novo', { casaId: DELA })))
    await assertFails(updateDoc(doc(filho(), na(DELA, 'filho')), editado({ administra: true })))
    await assertFails(updateDoc(doc(vizinha(), na(DELA, 'filho')), editado({ administra: true })))
    await assertFails(deleteDoc(doc(vizinha(), na(DELA, 'vizinha'))))
    await assertFails(updateDoc(doc(vizinha(), convite('filho')), editado({ ativo: false })))
  })
})
