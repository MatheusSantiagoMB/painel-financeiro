import { type ReactNode, useId } from 'react'

interface PropsDoControle {
  id: string
  'aria-invalid': boolean
  'aria-describedby': string | undefined
}

interface Props {
  rotulo: string
  erro?: string | undefined
  ajuda?: string
  children: (controle: PropsDoControle) => ReactNode
}

/** Rótulo visível, ajuda e erro ligados ao controle para quem usa leitor de tela. */
export function Campo({ rotulo, erro, ajuda, children }: Props) {
  const id = useId()
  const idTexto = `${id}-texto`
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {rotulo}
      </label>
      {children({
        id,
        'aria-invalid': !!erro,
        'aria-describedby': erro || ajuda ? idTexto : undefined,
      })}
      {erro ? (
        <p id={idTexto} className="text-sm text-destructive">
          {erro}
        </p>
      ) : (
        ajuda && (
          <p id={idTexto} className="text-sm text-muted-foreground">
            {ajuda}
          </p>
        )
      )}
    </div>
  )
}
