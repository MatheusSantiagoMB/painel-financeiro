import { type FirebaseApp, initializeApp } from 'firebase/app'
import { type Auth, connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, type Firestore, getFirestore } from 'firebase/firestore'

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
