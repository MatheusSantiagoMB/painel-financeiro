import { Link, type LinkProps } from '@tanstack/react-router'
import { ChevronRight, type LucideIcon } from 'lucide-react'
import { useId } from 'react'
import type { Cor } from '@/lib/aparencia'
import { Figura } from './Figura'

interface Props {
  para: LinkProps['to']
  Icone: LucideIcon
  cor: Cor
  titulo: string
  apoio: string
}

/** Leva a outra tela: desenho, nome e para que serve. A linha inteira é o botão. */
export function LinhaDeMenu({ para, Icone, cor, titulo, apoio }: Props) {
  const id = useId()
  return (
    <Link
      to={para}
      aria-labelledby={`${id}-titulo`}
      aria-describedby={`${id}-apoio`}
      className="flex min-h-20 items-center gap-4 px-4 py-3 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <Figura Icone={Icone} cor={cor} grande />
      <span className="min-w-0 flex-1">
        <span id={`${id}-titulo`} className="block text-lg leading-snug font-semibold">
          {titulo}
        </span>
        <span id={`${id}-apoio`} className="block text-sm text-muted-foreground">
          {apoio}
        </span>
      </span>
      <ChevronRight aria-hidden="true" className="size-6 shrink-0 text-muted-foreground" />
    </Link>
  )
}
