import { useSyncExternalStore } from 'react'

function assinar(avisar: () => void) {
  window.addEventListener('online', avisar)
  window.addEventListener('offline', avisar)
  return () => {
    window.removeEventListener('online', avisar)
    window.removeEventListener('offline', avisar)
  }
}

export const useConectado = () => useSyncExternalStore(assinar, () => navigator.onLine)
