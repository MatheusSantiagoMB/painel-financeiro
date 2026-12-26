import { createContext, useContext } from 'react'
import { z } from 'zod'
import { type Casa, casaDe } from './firebase'

/** O convite para o app, em `acessos/{e-mail}`. Os mesmos limites de firestore.rules. */
export const esquemaAcesso = z.object({
  id: z.string().min(1),
  nome: z.string().min(1).max(60),
  email: z.string().min(3).max(200),
  /** Nulo: a pessoa só tem o painel individual. */
  casaId: z.string().min(1).max(128).nullable(),
  ativo: z.boolean(),
  criadoEm: z.number(),
  atualizadoEm: z.number(),
})
export type Acesso = z.infer<typeof esquemaAcesso>

/** A casa de quem criou o app, que já existia antes dos convites. */
export const CASA_DO_DONO = 'casa'

/**
 * A casa que a pessoa abre. Quem não tem nenhuma vê a que pode criar, ainda vazia: o id é o UID
 * dela. Sem convite, é o dono do app ou alguém que ele convidou antes dos convites.
 */
export const casaDaPessoa = (uid: string, acesso: Pick<Acesso, 'casaId'> | null): string =>
  acesso ? (acesso.casaId ?? uid) : CASA_DO_DONO

export const ContextoDaCasaAtual = createContext<string | null>(null)

/** Onde ler e gravar a área compartilhada. Só funciona dentro do Portao. */
export function useCasaAtual(): Casa {
  const id = useContext(ContextoDaCasaAtual)
  if (!id) throw new Error('useCasaAtual precisa estar dentro do Portao')
  return casaDe(id)
}
