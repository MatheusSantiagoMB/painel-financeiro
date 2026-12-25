import { cn } from 'cn'

interface Props {
  rotulo: string
  percentual: number
  alerta?: boolean
}

/** Barra de andamento. Passar de 100 enche a barra, e o texto ao lado diz quanto passou. */
export function Barra({ rotulo, percentual, alerta = false }: Props) {
  const cheio = Math.min(100, percentual)
  return (
    <div
      role="progressbar"
      aria-label={rotulo}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={cheio}
      aria-valuetext={`${percentual}%`}
      className="h-3 overflow-hidden rounded-full bg-muted"
    >
      <div
        className={cn('h-full rounded-full', alerta ? 'bg-destructive' : 'bg-ring')}
        style={{ width: `${cheio}%` }}
      />
    </div>
  )
}
