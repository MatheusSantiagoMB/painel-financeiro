import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FirebaseError } from 'firebase/app'
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth'
import { collection, getDocs, limit, query } from 'firebase/firestore/lite'
import { useEffect, useRef, useState } from 'react'
import { firebase } from '@/lib/firebase'
import { esquemaUsuario, type Usuario } from './esquema'

export type Sessao =
  | { estado: 'carregando' }
  | { estado: 'fora' }
  | { estado: 'dentro'; usuario: Usuario }
  | { estado: 'erro' }

/** Acompanha o login. Ao sair ou trocar de pessoa, apaga tudo o que estava em cache. */
export function useSessao(): Sessao {
  const cliente = useQueryClient()
  const uidAnterior = useRef<string | null>(null)
  const [sessao, setSessao] = useState<Sessao>({ estado: 'carregando' })

  useEffect(
    () =>
      onAuthStateChanged(
        firebase().auth,
        (conta) => {
          if (uidAnterior.current && uidAnterior.current !== conta?.uid) cliente.clear()
          uidAnterior.current = conta?.uid ?? null
          if (!conta) {
            setSessao({ estado: 'fora' })
            return
          }
          const usuario = esquemaUsuario.parse({
            uid: conta.uid,
            nome: conta.displayName,
            email: conta.email,
          })
          setSessao({ estado: 'dentro', usuario })
        },
        () => setSessao({ estado: 'erro' }),
      ),
    [cliente],
  )
  return sessao
}

/** Quem não está na lista de `firestore.rules` recebe "negado" na primeira leitura. */
async function testarAcesso(uid: string): Promise<'liberado' | 'negado'> {
  try {
    await getDocs(query(collection(firebase().db, `usuarios/${uid}/contas`), limit(1)))
    return 'liberado'
  } catch (erro) {
    if (erro instanceof FirebaseError && erro.code === 'permission-denied') return 'negado'
    throw erro
  }
}

export function useAcesso(uid: string) {
  return useQuery({
    queryKey: ['acesso', uid],
    queryFn: () => testarAcesso(uid),
    staleTime: Number.POSITIVE_INFINITY,
    // Só relê se a primeira vez falhou: com o acesso liberado, o dado nunca fica velho.
    refetchOnReconnect: true,
  })
}

const MENSAGENS: Record<string, string> = {
  'auth/popup-blocked':
    'O navegador bloqueou a janela do Google. Libere pop-ups para este site e tente de novo.',
  'auth/unauthorized-domain':
    'Este endereço ainda não está liberado no Firebase. Adicione-o em Authentication, Domínios autorizados.',
  'auth/operation-not-allowed': 'O login do Google ainda não está ativado no Firebase.',
  'auth/network-request-failed': 'Sem conexão com o Google. Confira a internet e tente de novo.',
}
const DESISTENCIAS = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']

/** Devolve a mensagem do erro, ou null se deu certo ou se a pessoa fechou a janela. */
async function tentarEntrar(entrar: () => Promise<unknown>): Promise<string | null> {
  try {
    await entrar()
    return null
  } catch (erro) {
    const codigo = erro instanceof FirebaseError ? erro.code : 'desconhecido'
    if (DESISTENCIAS.includes(codigo)) return null
    return MENSAGENS[codigo] ?? `Não foi possível entrar (${codigo}). Tente de novo.`
  }
}

export function entrarComGoogle() {
  const provedor = new GoogleAuthProvider()
  provedor.setCustomParameters({ prompt: 'select_account' })
  return tentarEntrar(() => signInWithPopup(firebase().auth, provedor))
}

/** Só existe no emulador; em produção não há login com senha. */
export function entrarComoUsuarioLocal() {
  return tentarEntrar(() =>
    signInWithEmailAndPassword(firebase().auth, 'dono@local.test', 'senha-local'),
  )
}

export function sair() {
  return signOut(firebase().auth)
}
