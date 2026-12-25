import { Link, type LinkProps } from '@tanstack/react-router'
import { House, List, type LucideIcon, Plus, Settings, Tag, Target, Wallet } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/componentes/ui/button'
import { NOME_DO_APP } from '@/lib/app'

interface Item {
  para: LinkProps['to']
  nome: string
  Icone: LucideIcon
}

// Uma tela só entra aqui quando existe. No celular cabem quatro, com o + no centro:
// Contas e Categorias ficam dentro de Configurações.
const LANCAMENTOS: Item = { para: '/lancamentos', nome: 'Lançamentos', Icone: List }
const PLANO: Item = { para: '/plano', nome: 'Plano', Icone: Target }
const CASA: Item = { para: '/casa', nome: 'Casa', Icone: House }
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
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r bg-card px-4 py-6 md:flex">
        <p className="px-3 text-lg font-bold">{NOME_DO_APP}</p>
        <Button onClick={aoLancar} className="text-base">
          <Plus aria-hidden="true" className="size-5" />
          Lançar
        </Button>
        <nav aria-label="Principal" className="flex flex-col gap-1">
          {[LANCAMENTOS, PLANO, CASA, CONTAS, CATEGORIAS, CONFIGURACOES].map(
            ({ para, nome, Icone }) => (
              <Link
                key={para}
                to={para}
                className="flex min-h-11 items-center gap-3 rounded-md px-3 text-muted-foreground hover:bg-muted hover:text-foreground data-[status=active]:bg-primary data-[status=active]:font-semibold data-[status=active]:text-primary-foreground"
              >
                <Icone aria-hidden="true" className="size-5" />
                {nome}
              </Link>
            ),
          )}
        </nav>
      </aside>

      <main className="mx-auto w-full max-w-4xl px-4 pt-5 pb-28 md:px-10 md:py-10">{children}</main>

      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 items-center border-t bg-card px-1 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] md:hidden"
      >
        <ItemDaBarra {...LANCAMENTOS} />
        <ItemDaBarra {...PLANO} />
        <Button
          size="icon-lg"
          aria-label="Lançar"
          onClick={aoLancar}
          className="justify-self-center rounded-full"
        >
          <Plus className="size-6" />
        </Button>
        <ItemDaBarra {...CASA} />
        <ItemDaBarra {...CONFIGURACOES} />
      </nav>
    </div>
  )
}

function ItemDaBarra({ para, nome, Icone }: Item) {
  return (
    <Link
      to={para}
      className="group flex min-h-12 flex-col items-center justify-center gap-0.5 text-[0.6875rem] text-muted-foreground data-[status=active]:font-semibold data-[status=active]:text-foreground"
    >
      <span className="rounded-md px-3 py-0.5 group-data-[status=active]:bg-primary group-data-[status=active]:text-primary-foreground">
        <Icone aria-hidden="true" className="size-5" />
      </span>
      {nome}
    </Link>
  )
}
