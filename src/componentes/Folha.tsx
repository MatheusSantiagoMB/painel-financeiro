import type { ReactNode } from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/componentes/ui/dialog'

interface Props {
  titulo: string
  aoFechar: () => void
  /** Durante uma gravação a folha não fecha, para a falha não passar despercebida. */
  ocupada: boolean
  /** Leva o foco para o primeiro campo que importa. */
  aoAbrir?: () => void
  children: ReactNode
}

/** Formulário por cima da tela: embaixo no celular, no centro no computador. */
export function Folha({ titulo, aoFechar, ocupada, aoAbrir, children }: Props) {
  return (
    <Dialog open onOpenChange={(aberta) => !aberta && !ocupada && aoFechar()}>
      <DialogContent
        aria-describedby={undefined}
        className="top-auto bottom-0 max-h-[92dvh] max-w-full translate-y-0 overflow-y-auto rounded-t-3xl rounded-b-none px-5 pt-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-base sm:top-1/2 sm:bottom-auto sm:max-w-md sm:-translate-y-1/2 sm:rounded-3xl"
        onOpenAutoFocus={(evento) => {
          if (!aoAbrir) return
          evento.preventDefault()
          aoAbrir()
        }}
        // Um toque fora não pode apagar o que já foi digitado.
        onInteractOutside={(evento) => evento.preventDefault()}
      >
        <DialogTitle className="pr-10 text-xl leading-tight font-semibold">{titulo}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  )
}
