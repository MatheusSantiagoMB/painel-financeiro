import { useSyncExternalStore } from 'react'

/** Evento do Chrome, Edge e Samsung Internet. O Safari não tem: lá a instalação é pelo menu. */
interface EventoDeInstalar extends Event {
  prompt: () => Promise<unknown>
}

const ehEventoDeInstalar = (evento: Event): evento is EventoDeInstalar => 'prompt' in evento

type Situacao = 'instalado' | 'pronto' | 'manual'

let convite: EventoDeInstalar | null = null
let instalado = false
const ouvintes = new Set<() => void>()

function avisar() {
  for (const ouvinte of ouvintes) ouvinte()
}

/** Guarda o convite do navegador, que chega uma vez só, logo ao abrir o app. */
export function iniciarInstalacao() {
  instalado = window.matchMedia('(display-mode: standalone)').matches
  window.addEventListener('beforeinstallprompt', (evento) => {
    if (!ehEventoDeInstalar(evento)) return
    evento.preventDefault()
    convite = evento
    avisar()
  })
  window.addEventListener('appinstalled', () => {
    instalado = true
    convite = null
    avisar()
  })
}

/** Deixa o app abrir sem internet. Sem suporte ou com falha, ele segue como um site comum. */
export function iniciarServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})
  })
}

/** O convite só vale uma vez. Se a pessoa recusar, sobra o caminho pelo menu do navegador. */
export async function instalar() {
  const atual = convite
  convite = null
  try {
    await atual?.prompt()
  } finally {
    avisar()
  }
}

function situacao(): Situacao {
  if (instalado) return 'instalado'
  return convite ? 'pronto' : 'manual'
}

export const useInstalacao = () =>
  useSyncExternalStore((ouvinte) => {
    ouvintes.add(ouvinte)
    return () => ouvintes.delete(ouvinte)
  }, situacao)
