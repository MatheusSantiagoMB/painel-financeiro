import { createContext, useContext } from 'react'
import type { Usuario } from './esquema'

export const ContextoUsuario = createContext<Usuario | null>(null)

/** A pessoa que entrou. Só funciona dentro do Portao, onde sempre existe alguém. */
export function useUsuario(): Usuario {
  const usuario = useContext(ContextoUsuario)
  if (!usuario) throw new Error('useUsuario precisa estar dentro do Portao')
  return usuario
}
