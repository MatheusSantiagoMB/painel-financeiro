import { cn } from 'cn'

// Escritas por inteiro, porque o Tailwind só gera classes que encontra no código.
const TONS = {
  casa: 'bg-casa-fundo text-casa',
  terceiro: 'bg-terceiro-fundo text-terceiro',
  recebido: 'bg-ok-fundo text-entrada',
  pendente: 'bg-muted text-muted-foreground',
  atrasado: 'bg-aviso text-destructive',
}

export type TomDoSelo = keyof typeof TONS

interface Props {
  tom: TomDoSelo
  children: string
}

/** Diz em uma palavra de onde veio ou em que pé está. A cor só reforça o texto. */
export function Selo({ tom, children }: Props) {
  return (
    <span
      className={cn(
        'inline-block max-w-36 shrink-0 truncate rounded-full px-3 py-1 text-sm leading-tight font-semibold',
        TONS[tom],
      )}
    >
      {children}
    </span>
  )
}
