import { useSyncExternalStore } from 'react'
import type { z } from 'zod'

export interface Preferencia<T extends string> {
  ler: () => T
  mudar: (valor: T) => void
  assinar: (avisar: () => void) => () => void
}

/** Uma escolha guardada só neste aparelho. O esquema precisa ter `.catch` com o valor padrão. */
export function criarPreferencia<T extends string>(
  chave: string,
  esquema: z.ZodType<T>,
): Preferencia<T> {
  const ouvintes = new Set<() => void>()

  function carregar(): T {
    try {
      return esquema.parse(localStorage.getItem(chave))
    } catch {
      // Navegador com armazenamento bloqueado.
      return esquema.parse(null)
    }
  }

  let atual = carregar()

  return {
    ler: () => atual,
    mudar: (valor) => {
      atual = valor
      try {
        localStorage.setItem(chave, valor)
      } catch {
        // Sem armazenamento, a escolha vale até fechar a página.
      }
      for (const avisar of ouvintes) avisar()
    },
    assinar: (avisar) => {
      ouvintes.add(avisar)
      return () => ouvintes.delete(avisar)
    },
  }
}

export function usePreferencia<T extends string>(preferencia: Preferencia<T>): T {
  return useSyncExternalStore(preferencia.assinar, preferencia.ler)
}
