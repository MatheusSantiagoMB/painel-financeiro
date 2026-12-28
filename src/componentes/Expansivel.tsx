import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { Dinheiro } from './Dinheiro'

interface Props {
  id: string
  titulo: string
  centavos: number
  apoio?: ReactNode
  children: ReactNode
}

/** Fechado, só o total. A lista abre com um toque. */
export function Expansivel({ id, titulo, centavos, apoio, children }: Props) {
  return (
    <section aria-labelledby={id} className="rounded-3xl border bg-card">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 rounded-3xl p-5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <h2 id={id} className="text-lg font-semibold">
              {titulo}
            </h2>
            <Dinheiro centavos={centavos} className="block text-3xl font-semibold tracking-tight" />
            {apoio && <span className="block text-muted-foreground">{apoio}</span>}
          </span>
          <ChevronDown
            aria-hidden="true"
            className="size-7 shrink-0 text-muted-foreground group-open:rotate-180"
          />
        </summary>
        <div className="px-5 pt-1 pb-5">{children}</div>
      </details>
    </section>
  )
}
