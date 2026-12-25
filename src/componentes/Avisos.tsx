import { Toaster } from 'sonner'
import { useTema } from '@/lib/tema'

const TEMAS = { claro: 'light', escuro: 'dark', sistema: 'system' } as const

/** Mensagens rápidas ("Gasto salvo"), no alto, longe dos botões de salvar. */
export function Avisos() {
  return (
    <Toaster
      theme={TEMAS[useTema()]}
      position="top-center"
      containerAriaLabel="Avisos"
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          fontFamily: 'inherit',
        } as React.CSSProperties
      }
      toastOptions={{ style: { fontSize: '1rem' } }}
    />
  )
}
