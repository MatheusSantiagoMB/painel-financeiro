import { useSyncExternalStore } from 'react'
import { z } from 'zod'

const esquemaTema = z.enum(['claro', 'escuro', 'sistema']).catch('sistema')
export type Tema = z.infer<typeof esquemaTema>

const CHAVE = 'tema'
const ouvintes = new Set<() => void>()
const sistemaEscuro = () => window.matchMedia('(prefers-color-scheme: dark)')

function lerTema(): Tema {
  try {
    return esquemaTema.parse(localStorage.getItem(CHAVE))
  } catch {
    // Navegador com armazenamento bloqueado.
    return 'sistema'
  }
}

let temaAtual = lerTema()

function aplicar() {
  const escuro = temaAtual === 'escuro' || (temaAtual === 'sistema' && sistemaEscuro().matches)
  document.documentElement.classList.toggle('dark', escuro)
}

/** Acompanha a troca de tema do aparelho enquanto o app está aberto. */
export function iniciarTema() {
  aplicar()
  sistemaEscuro().addEventListener('change', aplicar)
}

export function mudarTema(tema: Tema) {
  temaAtual = tema
  try {
    localStorage.setItem(CHAVE, tema)
  } catch {
    // Sem armazenamento, a escolha vale até fechar a página.
  }
  aplicar()
  for (const avisar of ouvintes) avisar()
}

export function useTema(): Tema {
  return useSyncExternalStore(
    (avisar) => {
      ouvintes.add(avisar)
      return () => ouvintes.delete(avisar)
    },
    () => temaAtual,
  )
}
