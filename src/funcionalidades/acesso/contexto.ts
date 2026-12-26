import { createContext, useContext } from 'react'
import type { Usuario } from './esquema'

interface UsuarioComAcesso extends Usuario {
  /** Entrou por convite. Quem não tem é o dono do app, ou alguém da casa dele de antes. */
  convidado: boolean
}

export const ContextoUsuario = createContext<UsuarioComAcesso | null>(null)

/** A pessoa que entrou. Só funciona dentro do Portao, onde sempre existe alguém. */
export function useUsuario(): UsuarioComAcesso {
  const usuario = useContext(ContextoUsuario)
  if (!usuario) throw new Error('useUsuario precisa estar dentro do Portao')
  return usuario
}
