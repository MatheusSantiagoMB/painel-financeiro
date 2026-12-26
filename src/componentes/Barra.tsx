import { cn } from 'cn'

interface Props {
  rotulo: string
  percentual: number
  alerta?: boolean
  /** Onde o mês está, de 0 a 100. Barra além do risco é gasto mais rápido que os dias. */
  hoje?: number
  /** Sobre o bloco escuro do Início. */
  noDestaque?: boolean
}

/** Passar de 100 enche a barra, e o texto ao lado diz quanto passou. */
export function Barra({ rotulo, percentual, alerta = false, hoje, noDestaque = false }: Props) {
  const cheio = Math.min(100, percentual)
  return (
    <div className="relative">
      <div
        role="progressbar"
        aria-label={rotulo}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={cheio}
        aria-valuetext={`${percentual}%`}
        className={cn(
          'h-2.5 overflow-hidden rounded-full',
          noDestaque ? 'bg-destaque-trilho' : 'bg-muted',
        )}
      >
        <div
          className={cn(
            'h-full rounded-full',
            alerta && !noDestaque ? 'bg-destructive' : 'bg-primary',
          )}
          style={{ width: `${cheio}%` }}
        />
      </div>
      {hoje !== undefined && (
        <span
          aria-hidden="true"
          className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-foreground"
          style={{ left: `${Math.min(99, Math.max(1, hoje))}%` }}
        />
      )}
    </div>
  )
}
