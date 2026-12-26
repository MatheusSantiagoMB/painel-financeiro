import { UserRound } from 'lucide-react'
import { Dinheiro } from '@/componentes/Dinheiro'
import { parcelaNoMes } from '@/dominio/devedores'
import type { Divida } from '../esquema'

interface Props {
  mes: string
  compras: Divida[]
  aoEscolher: (compra: Divida) => void
}

/** As compras de outra pessoa em uma fatura. Nunca se parecem com as minhas. */
export function ListaDaFatura({ mes, compras, aoEscolher }: Props) {
  return (
    <ul>
      {compras.map((compra) => {
        const parcela = parcelaNoMes(compra, mes)
        return (
          <li key={compra.id}>
            <button
              type="button"
              onClick={() => aoEscolher(compra)}
              className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center gap-3 rounded-2xl px-2 py-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
            >
              <span
                aria-hidden="true"
                className="grid size-10 shrink-0 place-items-center rounded-full bg-terceiro-fundo text-terceiro"
              >
                <UserRound className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{compra.descricao}</span>
                {parcela && (
                  <span className="block text-sm text-muted-foreground">
                    Parcela {parcela.numero} de {parcela.total}
                  </span>
                )}
              </span>
              <Dinheiro centavos={compra.valorCentavos} className="font-semibold text-terceiro" />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
