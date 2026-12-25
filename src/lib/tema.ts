import { z } from 'zod'
import { criarPreferencia, usePreferencia } from './preferencia'

const esquemaTema = z.enum(['claro', 'escuro', 'sistema']).catch('sistema')
export type Tema = z.infer<typeof esquemaTema>

const preferencia = criarPreferencia<Tema>('tema', esquemaTema)
const sistemaEscuro = () => window.matchMedia('(prefers-color-scheme: dark)')

function aplicar() {
  const tema = preferencia.ler()
  const escuro = tema === 'escuro' || (tema === 'sistema' && sistemaEscuro().matches)
  document.documentElement.classList.toggle('dark', escuro)
}

/** Acompanha a troca de tema do aparelho enquanto o app está aberto. */
export function iniciarTema() {
  aplicar()
  sistemaEscuro().addEventListener('change', aplicar)
}

export function mudarTema(tema: Tema) {
  preferencia.mudar(tema)
  aplicar()
}

export const useTema = () => usePreferencia(preferencia)
