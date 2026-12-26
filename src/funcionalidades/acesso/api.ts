import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FirebaseError } from 'firebase/app'
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth'
import { collection, doc, getDoc, getDocs, limit, query } from 'firebase/firestore/lite'
import { useEffect, useRef, useState } from 'react'
import { type Acesso, CASA_DO_DONO, esquemaAcesso } from '@/lib/acessos'
import { casaDe, colecao, criarNovo, editar, firebase, gravar, ler, RAIZ } from '@/lib/firebase'
import { type DadosConvite, esquemaUsuario, type Usuario } from './esquema'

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

type Entrada = { estado: 'negado' } | { estado: 'liberado'; convite: Acesso | null }

/** Quem não foi convidado nem está em `firestore.rules` recebe "negado" na primeira leitura. */
async function testarAcesso({ uid, email }: Usuario): Promise<Entrada> {
  try {
    await getDocs(query(collection(firebase().db, `usuarios/${uid}/contas`), limit(1)))
  } catch (erro) {
    if (erro instanceof FirebaseError && erro.code === 'permission-denied') {
      return { estado: 'negado' }
    }
    throw erro
  }
  if (!email) return { estado: 'liberado', convite: null }
  const convite = await getDoc(doc(colecao(RAIZ, 'acessos', esquemaAcesso), email.toLowerCase()))
  return { estado: 'liberado', convite: convite.data() ?? null }
}

export function useAcesso(usuario: Usuario) {
  return useQuery({
    queryKey: ['acesso', usuario.uid],
    queryFn: () => testarAcesso(usuario),
    staleTime: Number.POSITIVE_INFINITY,
    // Só relê se a primeira vez falhou: com o acesso liberado, o dado nunca fica velho.
    refetchOnReconnect: true,
  })
}

// ---------- Convites para o app ----------

/** Só o dono do app pode ler a lista. */
export function useAcessos() {
  return useQuery({
    queryKey: ['acessos'],
    queryFn: async (): Promise<Acesso[]> => {
      const resposta = await getDocs(colecao(RAIZ, 'acessos', esquemaAcesso))
      return resposta.docs.map((d) => d.data()).sort((a, b) => a.nome.localeCompare(b.nome))
    },
  })
}

export class JaUsaOApp extends Error {}

/** Convida só para o painel individual. A pessoa pode criar a casa dela depois. */
export function useConvidar() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ nome, email }: DadosConvite) =>
      gravar(async (t) => {
        const [convite, daCasa] = await Promise.all([
          ler(t, RAIZ, 'acessos', email, esquemaAcesso),
          // Quem entrou pela casa antes dos convites não tem um, mas já usa o app.
          t.get(doc(firebase().db, `${casaDe(CASA_DO_DONO).compartilhado}/pessoas`, email)),
        ])
        if (convite || daCasa.exists()) throw new JaUsaOApp()
        criarNovo(t, RAIZ, {
          nome: 'acessos',
          id: email,
          campos: { nome, email, casaId: null, ativo: true },
        })
      }),
    onSettled: () => cliente.invalidateQueries({ queryKey: ['acessos'] }),
  })
}

export function useBloquear() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ativo }: { id: string; ativo: boolean }) =>
      gravar(async (t) => editar(t, RAIZ, { nome: 'acessos', id, campos: { ativo } })),
    onSettled: () => cliente.invalidateQueries({ queryKey: ['acessos'] }),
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
