import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/componentes/ui/button'
import { formatarMes, somarMesesAoMes } from '@/dominio/datas'

// Os limites que o banco aceita em `mes`.
const PRIMEIRO_MES = '2000-01'
const ULTIMO_MES = '2099-12'

interface Props {
  mes: string
  aoMudar: (mes: string) => void
}

export function SeletorMes({ mes, aoMudar }: Props) {
  return (
    <div className="flex flex-1 items-center justify-between gap-1 sm:max-w-sm sm:flex-none">
      <Button
        variant="outline"
        size="icon"
        aria-label="Mês anterior"
        disabled={mes <= PRIMEIRO_MES}
        onClick={() => aoMudar(somarMesesAoMes(mes, -1))}
      >
        <ChevronLeft className="size-7" />
      </Button>
      <span
        aria-live="polite"
        className="text-center leading-tight sm:min-w-48 text-lg font-semibold"
      >
        {formatarMes(mes)}
      </span>
      <Button
        variant="outline"
        size="icon"
        aria-label="Próximo mês"
        disabled={mes >= ULTIMO_MES}
        onClick={() => aoMudar(somarMesesAoMes(mes, 1))}
      >
        <ChevronRight className="size-7" />
      </Button>
    </div>
  )
}
