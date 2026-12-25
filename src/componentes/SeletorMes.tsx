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
    <div className="-ml-3 flex items-center">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Mês anterior"
        disabled={mes <= PRIMEIRO_MES}
        onClick={() => aoMudar(somarMesesAoMes(mes, -1))}
      >
        <ChevronLeft className="size-5" />
      </Button>
      <span aria-live="polite" className="min-w-44 text-center text-lg font-semibold">
        {formatarMes(mes)}
      </span>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Próximo mês"
        disabled={mes >= ULTIMO_MES}
        onClick={() => aoMudar(somarMesesAoMes(mes, 1))}
      >
        <ChevronRight className="size-5" />
      </Button>
    </div>
  )
}
