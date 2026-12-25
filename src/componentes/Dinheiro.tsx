import { cn } from 'cn'
import { formatarDinheiro } from '@/dominio/dinheiro'
import { useValoresOcultos } from '@/lib/valoresOcultos'

interface Props {
  centavos: number
  /** Mostra "+" ou "−" e pinta de verde ou vermelho. Sem isto, só valor negativo se destaca. */
  comSinal?: boolean
  className?: string
}

export function Dinheiro({ centavos, comSinal = false, className }: Props) {
  const ocultos = useValoresOcultos()
  if (ocultos) {
    return (
      <span className={cn('text-muted-foreground', className)}>
        <span aria-hidden="true">R$ ••••</span>
        <span className="sr-only">valor escondido</span>
      </span>
    )
  }
  return (
    <span
      className={cn(
        'whitespace-nowrap tabular-nums',
        comSinal && centavos > 0 && 'text-entrada',
        centavos < 0 && 'text-saida',
        className,
      )}
    >
      {formatarDinheiro(centavos, { sinal: comSinal })}
    </span>
  )
}
