import { type FirebaseApp, initializeApp } from 'firebase/app'
import { type Auth, connectAuthEmulator, getAuth } from 'firebase/auth'
import {
  collection,
  connectFirestoreEmulator,
  type DocumentData,
  doc,
  type Firestore,
  getFirestore,
  runTransaction,
  serverTimestamp,
  Timestamp,
  type Transaction,
} from 'firebase/firestore/lite'
import type { z } from 'zod'

export const usarEmuladores = import.meta.env.VITE_USAR_EMULADORES === 'true'

const variaveis = {
  VITE_FIREBASE_API_KEY: import.meta.env.VITE_FIREBASE_API_KEY,
  VITE_FIREBASE_AUTH_DOMAIN: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  VITE_FIREBASE_PROJECT_ID: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  VITE_FIREBASE_APP_ID: import.meta.env.VITE_FIREBASE_APP_ID,
}

/** Nomes das variáveis que faltam. Com emuladores, nenhuma é necessária. */
export const variaveisFaltando: string[] = usarEmuladores
  ? []
  : Object.entries(variaveis)
      .filter(([, valor]) => !valor)
      .map(([nome]) => nome)

interface Servicos {
  app: FirebaseApp
  auth: Auth
  db: Firestore
}

let servicos: Servicos | undefined

function iniciar(): Servicos {
  if (usarEmuladores) {
    // Projeto "demo-": o SDK nunca fala com um projeto real, mesmo por engano.
    const app = initializeApp({ apiKey: 'demo', projectId: 'demo-financeiro' })
    const auth = getAuth(app)
    const db = getFirestore(app)
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
    return { app, auth, db }
  }
  if (variaveisFaltando.length > 0) {
    throw new Error(`Faltam variáveis do Firebase: ${variaveisFaltando.join(', ')}`)
  }
  const app = initializeApp({
    apiKey: variaveis.VITE_FIREBASE_API_KEY,
    authDomain: variaveis.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: variaveis.VITE_FIREBASE_PROJECT_ID,
    appId: variaveis.VITE_FIREBASE_APP_ID,
  })
  return { app, auth: getAuth(app), db: getFirestore(app) }
}

/** Inicia só no primeiro uso, para a tela de configuração incompleta conseguir abrir. */
export function firebase(): Servicos {
  servicos ??= iniciar()
  return servicos
}

/** A área compartilhada de uma casa. Os dados pessoais ficam no espaço da pessoa: o UID dela. */
export interface Casa {
  id: string
  compartilhado: string
}
export const casaDe = (id: string): Casa => ({ id, compartilhado: `casas/${id}` })
/** Fora de qualquer pessoa ou casa: só os convites do app. */
export const RAIZ = { compartilhado: null } as const
export type Espaco = string | Casa | typeof RAIZ

export type Colecao =
  | 'contas'
  | 'categorias'
  | 'lancamentos'
  | 'preferencias'
  | 'orcamentos'
  | 'recorrencias'
  | 'metas'
  | 'devedores'
  | 'dividas'
  | 'recebimentos'
  | 'guardados'
  | 'fotosMensais'
  | `metas/${string}/movimentos`
  | 'pessoas'
  | 'faturas'
  | `faturas/${string}/itens`
  | 'caixinha'
  | 'despesas'
  | 'acessos'

const caminho = (espaco: Espaco, nome: Colecao) => {
  if (typeof espaco === 'string') return `usuarios/${espaco}/${nome}`
  return espaco.compartilhado === null ? nome : `${espaco.compartilhado}/${nome}`
}

/** Coleção do espaço. Cada documento lido passa pelo esquema; um inválido vira erro visível. */
export function colecao<T extends DocumentData>(
  espaco: Espaco,
  nome: Colecao,
  esquema: z.ZodType<T>,
) {
  return collection(firebase().db, caminho(espaco, nome)).withConverter<T>({
    toFirestore: () => {
      throw new Error('Grave com gravar(), criar() e editar()')
    },
    fromFirestore: (documento) => {
      const campos = Object.entries(documento.data()).map(([campo, valor]) => [
        campo,
        valor instanceof Timestamp ? valor.toMillis() : valor,
      ])
      return esquema.parse({ ...Object.fromEntries(campos), id: documento.id })
    },
  })
}

export const novoId = () => crypto.randomUUID()

const referencia = (espaco: Espaco, nome: Colecao, id: string) =>
  doc(firebase().db, caminho(espaco, nome), id)

/**
 * Grava tudo ou nada, e só termina com a resposta do servidor. Sem internet, falha: a gravação
 * comum do Firestore ficaria numa fila e seria enviada depois, sem a pessoa saber.
 */
export function gravar(operacao: (transacao: Transaction) => Promise<void>): Promise<void> {
  return runTransaction(firebase().db, operacao, { maxAttempts: 2 })
}

/** Lê dentro da transação, para decidir com o que está no servidor agora. */
export async function ler<T extends DocumentData>(
  transacao: Transaction,
  espaco: Espaco,
  nome: Colecao,
  id: string,
  esquema: z.ZodType<T>,
): Promise<T | undefined> {
  return (await transacao.get(doc(colecao(espaco, nome, esquema), id))).data()
}

/** Como ler(), mas falha se o documento foi apagado em outro aparelho. */
export async function exigir<T extends DocumentData>(
  ...[transacao, espaco, nome, id, esquema]: Parameters<typeof ler<T>>
): Promise<T> {
  const atual = await ler(transacao, espaco, nome, id, esquema)
  if (atual) return atual
  throw Object.assign(new Error(`${nome}/${id} não existe`), { code: 'not-found' })
}

interface Novo {
  nome: Colecao
  id: string
  campos: DocumentData
}

interface Criacao extends Novo {
  /** Padrão: atualizar, porque a tentativa anterior pode ter gravado sem a resposta chegar. */
  seExistir?: 'atualizar' | 'manter'
}

/**
 * Cria os documentos sem nunca duplicar: repetir com os mesmos ids atualiza o que já está lá.
 * Assim, quem corrige o valor depois de uma falha de conexão vê gravado o valor corrigido.
 */
export async function criar(transacao: Transaction, espaco: Espaco, novos: Criacao[]) {
  const alvos = novos.map((novo) => ({ ...novo, ref: referencia(espaco, novo.nome, novo.id) }))
  const atuais = await Promise.all(alvos.map(({ ref }) => transacao.get(ref)))
  alvos.forEach(({ ref, campos, seExistir }, i) => {
    const atualizadoEm = serverTimestamp()
    if (!atuais[i]?.exists()) {
      transacao.set(ref, { ...campos, criadoEm: serverTimestamp(), atualizadoEm })
    } else if (seExistir !== 'manter') {
      transacao.update(ref, { ...campos, atualizadoEm })
    }
  })
}

/** Para quem já leu nesta transação e sabe que o documento não existe. */
export function criarNovo(transacao: Transaction, espaco: Espaco, { nome, id, campos }: Novo) {
  const agora = serverTimestamp()
  transacao.set(referencia(espaco, nome, id), { ...campos, criadoEm: agora, atualizadoEm: agora })
}

export function editar(transacao: Transaction, espaco: Espaco, { nome, id, campos }: Novo) {
  transacao.update(referencia(espaco, nome, id), { ...campos, atualizadoEm: serverTimestamp() })
}

export function apagar(transacao: Transaction, espaco: Espaco, nome: Colecao, id: string) {
  transacao.delete(referencia(espaco, nome, id))
}
