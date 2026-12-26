import { Link, type LinkProps } from '@tanstack/react-router'
import {
  ChartBar,
  CreditCard,
  Handshake,
  House,
  LayoutGrid,
  List,
  type LucideIcon,
  PiggyBank,
  Plus,
  Settings,
  Tag,
  Target,
  Wallet,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/componentes/ui/button'
import { NOME_DO_APP } from '@/lib/app'

interface Item {
  para: LinkProps['to']
  nome: string
  Icone: LucideIcon
}

// Uma tela só entra aqui quando existe. No celular cabem quatro, com o + no centro: as outras se
// abrem pelo Início, e a engrenagem leva às Configurações.
const INICIO: Item = { para: '/', nome: 'Início', Icone: LayoutGrid }
const TE_DEVE: Item = { para: '/te-deve', nome: 'Te deve', Icone: Handshake }
const LANCAMENTOS: Item = { para: '/lancamentos', nome: 'Lançamentos', Icone: List }
const PLANO: Item = { para: '/plano', nome: 'Plano', Icone: Target }
const CASA: Item = { para: '/casa', nome: 'Casa', Icone: House }
const CARTOES: Item = { para: '/cartoes', nome: 'Cartões', Icone: CreditCard }
const GRAFICOS: Item = { para: '/graficos', nome: 'Gráficos', Icone: ChartBar }
const PATRIMONIO: Item = { para: '/patrimonio', nome: 'Patrimônio', Icone: PiggyBank }
const CONTAS: Item = { para: '/contas', nome: 'Contas', Icone: Wallet }
const CATEGORIAS: Item = { para: '/categorias', nome: 'Categorias', Icone: Tag }
const CONFIGURACOES: Item = { para: '/configuracoes', nome: 'Configurações', Icone: Settings }

interface Props {
  aoLancar: () => void
  children: ReactNode
}

export function Casca({ aoLancar, children }: Props) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-5 overflow-y-auto px-4 py-6 md:flex">
        <p className="px-3 text-lg font-semibold">{NOME_DO_APP}</p>
        <Button onClick={aoLancar} className="text-base">
          <Plus aria-hidden="true" className="size-5" />
          Lançar
        </Button>
        <nav aria-label="Principal" className="flex flex-col gap-1">
          {[
            INICIO,
            LANCAMENTOS,
            CARTOES,
            PLANO,
            TE_DEVE,
            CASA,
            GRAFICOS,
            PATRIMONIO,
            CONTAS,
            CATEGORIAS,
            CONFIGURACOES,
          ].map(({ para, nome, Icone }) => (
            <Link
              key={para}
              to={para}
              activeOptions={{ exact: para === '/' }}
              className="flex min-h-11 items-center gap-3 rounded-full px-3 text-muted-foreground hover:bg-muted hover:text-foreground data-[status=active]:bg-card data-[status=active]:font-semibold data-[status=active]:text-foreground"
            >
              <Icone aria-hidden="true" className="size-5" />
              {nome}
            </Link>
          ))}
        </nav>
      </aside>

      <main className="mx-auto w-full max-w-4xl px-4 pt-5 pb-32 md:px-10 md:py-10">{children}</main>

      <nav
        aria-label="Principal"
        className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-10 mx-auto grid max-w-md grid-cols-5 items-center rounded-full bg-card px-2 py-1.5 shadow-[0_6px_28px_-6px_rgb(18_38_45/0.28)] ring-1 ring-border md:hidden"
      >
        <ItemDaBarra {...INICIO} />
        <ItemDaBarra {...LANCAMENTOS} />
        <Button
          size="icon-lg"
          aria-label="Lançar"
          onClick={aoLancar}
          className="justify-self-center rounded-full"
        >
          <Plus className="size-6" />
        </Button>
        <ItemDaBarra {...PLANO} />
        <ItemDaBarra {...CASA} />
      </nav>
    </div>
  )
}

function ItemDaBarra({ para, nome, Icone }: Item) {
  return (
    <Link
      to={para}
      activeOptions={{ exact: para === '/' }}
      className="group flex min-h-12 flex-col items-center justify-center gap-0.5 text-[0.6875rem] text-muted-foreground data-[status=active]:font-semibold data-[status=active]:text-foreground"
    >
      <span className="rounded-full px-3 py-0.5 group-data-[status=active]:bg-muted">
        <Icone aria-hidden="true" className="size-5" />
      </span>
      {nome}
    </Link>
  )
}
