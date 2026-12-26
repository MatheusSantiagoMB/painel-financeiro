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
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

let ambiente: RulesTestEnvironment

beforeAll(async () => {
  const rules = readFileSync('firestore.rules', 'utf8')
  ambiente = await initializeTestEnvironment({ projectId: 'demo-plano', firestore: { rules } })
})
beforeEach(() => ambiente.clearFirestore())
afterAll(() => ambiente?.cleanup())

const UID = 'dono-local'
const banco = (uid = UID) =>
  ambiente
    .authenticatedContext(uid, { email: `${uid}@local.test`, email_verified: true })
    .firestore()
const em = (caminho: string, uid = UID) => doc(banco(uid), `usuarios/${UID}/${caminho}`)
const carimbos = () => ({ criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp() })

const modelos = {
  'orcamentos/2026-12': { mes: '2026-12', limiteCentavos: 100000, categoriasFora: ['saude'] },
  'recorrencias/r1': {
    tipo: 'saida',
    descricao: 'Assinatura fictícia',
    valorCentavos: 4000,
    dia: 31,
    contaId: 'c1',
    categoriaId: 'lazer',
    ativa: true,
    geradoAte: '2026-11',
    fim: null,
  },
  'devedores/d1': { nome: 'Pessoa fictícia' },
  'dividas/v1': {
    devedorId: 'd1',
    descricao: 'Compra fictícia',
    valorCentavos: 5000,
    primeiroMes: '2027-01',
    vezes: 3,
  },
  'dividas/v2': {
    devedorId: 'd1',
    contaId: 'cartao',
    descricao: 'Compra no cartão',
    valorCentavos: 5000,
    primeiroMes: '2027-01',
    vezes: 1,
    parcelaNumero: 5,
    parcelaTotal: 12,
  },
  'guardados/g1': { nome: 'Caixinha fictícia', valorCentavos: 100000, meu: true },
  'fotosMensais/2026-12': { patrimonioCentavos: -5000 },
  'recebimentos/r1': { devedorId: 'd1', valorCentavos: 5000, data: '2026-12-25' },
  'metas/m1': { nome: 'Reserva', alvoCentavos: 1000000, prazo: '2028-09' },
  'metas/m1/movimentos/v1': { valorCentavos: 5000, data: '2026-12-25' },
}
const caminhos = Object.entries(modelos)

describe.each(caminhos)('%s', (caminho, campos) => {
  it('o dono cria, lê, edita e apaga', async () => {
    await assertSucceeds(setDoc(em(caminho), { ...campos, ...carimbos() }))
    await assertSucceeds(updateDoc(em(caminho), { ...campos, atualizadoEm: serverTimestamp() }))
    await assertSucceeds(
      getDocs(collection(banco(), `usuarios/${UID}/${caminho.slice(0, caminho.lastIndexOf('/'))}`)),
    )
    await assertSucceeds(deleteDoc(em(caminho)))
  })

  it('outra pessoa não lê nem grava', async () => {
    await assertFails(setDoc(em(caminho, 'intruso'), { ...campos, ...carimbos() }))
    await assertFails(
      getDocs(
        collection(
          banco('intruso'),
          `usuarios/${UID}/${caminho.slice(0, caminho.lastIndexOf('/'))}`,
        ),
      ),
    )
  })

  it('campo a mais, campo faltando e carimbo inventado são recusados', async () => {
    const [primeiro = ''] = Object.keys(campos)
    const { [primeiro]: _, ...incompleto } = campos as Record<string, unknown>
    await assertFails(setDoc(em(caminho), { ...campos, ...carimbos(), extra: 1 }))
    await assertFails(setDoc(em(caminho), { ...incompleto, ...carimbos() }))
    await assertFails(setDoc(em(caminho), { ...campos, ...carimbos(), criadoEm: new Date(0) }))
  })
})

const recusados: [keyof typeof modelos, string, Record<string, unknown>][] = [
  ['orcamentos/2026-12', 'mês diferente do id', { mes: '2027-01' }],
  ['orcamentos/2026-12', 'teto zero', { limiteCentavos: 0 }],
  ['orcamentos/2026-12', 'teto quebrado', { limiteCentavos: 10.5 }],
  ['orcamentos/2026-12', 'categorias que não são lista', { categoriasFora: 'saude' }],
  ['recorrencias/r1', 'valor negativo', { valorCentavos: -4000 }],
  ['recorrencias/r1', 'dia 32', { dia: 32 }],
  ['recorrencias/r1', 'transferência', { tipo: 'transferencia' }],
  ['recorrencias/r1', 'mês inválido', { geradoAte: '2026-13' }],
  ['recorrencias/r1', 'fim que não é mês', { fim: '2026-12-01' }],
  ['devedores/d1', 'nome em branco', { nome: ' ' }],
  ['dividas/v1', 'valor negativo', { valorCentavos: -1 }],
  ['dividas/v1', 'zero parcelas', { vezes: 0 }],
  ['dividas/v1', '49 parcelas', { vezes: 49 }],
  ['dividas/v1', 'mês inválido', { primeiroMes: '2027-13' }],
  ['dividas/v1', 'sem pessoa', { devedorId: '' }],
  ['dividas/v2', 'cartão que não é texto', { contaId: 1 }],
  ['dividas/v2', 'número da parcela sem o total', { parcelaTotal: null }],
  ['dividas/v2', 'parcela zero', { parcelaNumero: 0 }],
  ['dividas/v2', 'parcela que não é inteira', { parcelaNumero: 1.5 }],
  ['dividas/v2', 'compra em 49 vezes', { parcelaTotal: 49 }],
  ['dividas/v2', 'mais parcelas que o total', { vezes: 9 }],
  ['guardados/g1', 'valor negativo', { valorCentavos: -1 }],
  ['guardados/g1', 'dono que não é sim ou não', { meu: 'eu' }],
  ['fotosMensais/2026-12', 'valor quebrado', { patrimonioCentavos: 1.5 }],
  ['recebimentos/r1', 'valor zero', { valorCentavos: 0 }],
  ['recebimentos/r1', 'data inválida', { data: '2026-02-30' }],
  ['metas/m1', 'alvo zero', { alvoCentavos: 0 }],
  ['metas/m1', 'nome em branco', { nome: '  ' }],
  ['metas/m1', 'prazo inválido', { prazo: 'logo' }],
  ['metas/m1/movimentos/v1', 'valor zero', { valorCentavos: 0 }],
  ['metas/m1/movimentos/v1', 'data inválida', { data: '2026-02-30' }],
  ['metas/m1/movimentos/v1', 'doSalario que não é sim ou não', { doSalario: 'sim' }],
]
it.each(recusados)('%s recusa %s', async (caminho, _, mudancas) => {
  await assertFails(setDoc(em(caminho), { ...modelos[caminho], ...mudancas, ...carimbos() }))
})

it('a consulta do teto que vale no mês é aceita', async () => {
  await assertSucceeds(
    getDocs(
      query(
        collection(banco(), `usuarios/${UID}/orcamentos`),
        where('mes', '<=', '2027-03'),
        orderBy('mes', 'desc'),
        limit(1),
      ),
    ),
  )
})

it('a foto do patrimônio só aceita um mês como id', async () => {
  await assertFails(setDoc(em('fotosMensais/hoje'), { patrimonioCentavos: 1, ...carimbos() }))
})
