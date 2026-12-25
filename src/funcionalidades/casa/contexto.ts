import { createContext, useContext } from 'react'
import type { Pessoa } from './esquema'

export const ContextoCasa = createContext<{ eu: Pessoa; pessoas: Pessoa[] } | null>(null)

/** Quem está usando e quem mora na casa. Só funciona dentro das telas da casa. */
export function useCasa() {
  const casa = useContext(ContextoCasa)
  if (!casa) throw new Error('useCasa precisa estar dentro da rota /casa')
  return casa
}
