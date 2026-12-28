import { cn } from 'cn'
import type { LucideIcon } from 'lucide-react'
import type { Cor } from '@/lib/aparencia'

// Escritas por inteiro, porque o Tailwind só gera classes que encontra no código.
const FUNDOS: Record<Cor, string> = {
  azul: 'bg-cat-azul',
  laranja: 'bg-cat-laranja',
  verde: 'bg-cat-verde',
  rosa: 'bg-cat-rosa',
  petroleo: 'bg-cat-petroleo',
  roxo: 'bg-cat-roxo',
  ocre: 'bg-cat-ocre',
  cinza: 'bg-cat-cinza',
}
export const fundoDaCor = (cor: Cor) => FUNDOS[cor]

/** Desenho em um círculo colorido. Enfeita e ajuda a achar: o nome vai sempre escrito ao lado. */
export function Figura({ Icone, cor, grande }: { Icone: LucideIcon; cor: Cor; grande?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center rounded-full text-card',
        grande ? 'size-12' : 'size-10',
        FUNDOS[cor],
      )}
    >
      <Icone className={grande ? 'size-6' : 'size-5'} />
    </span>
  )
}
