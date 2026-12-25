import { Link, type LinkProps } from '@tanstack/react-router'
import { LayoutDashboard, type LucideIcon, Settings } from 'lucide-react'
import type { ReactNode } from 'react'
import { NOME_DO_APP } from '@/lib/app'

// Uma tela só entra aqui quando existe.
const ITENS: { para: LinkProps['to']; nome: string; Icone: LucideIcon }[] = [
  { para: '/', nome: 'Painel', Icone: LayoutDashboard },
  { para: '/configuracoes', nome: 'Configurações', Icone: Settings },
]

export function Casca({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-8 border-r bg-card px-4 py-6 md:flex">
        <p className="px-3 text-lg font-bold">{NOME_DO_APP}</p>
        <nav aria-label="Principal" className="flex flex-col gap-1">
          {ITENS.map(({ para, nome, Icone }) => (
            <Link
              key={para}
              to={para}
              className="flex min-h-11 items-center gap-3 rounded-md px-3 text-muted-foreground hover:bg-muted hover:text-foreground data-[status=active]:bg-primary data-[status=active]:font-semibold data-[status=active]:text-primary-foreground"
            >
              <Icone aria-hidden="true" className="size-5" />
              {nome}
            </Link>
          ))}
        </nav>
      </aside>

      <main className="mx-auto w-full max-w-4xl px-4 pt-6 pb-28 md:px-10 md:py-10">{children}</main>

      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 flex justify-around border-t bg-card px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] md:hidden"
      >
        {ITENS.map(({ para, nome, Icone }) => (
          <Link
            key={para}
            to={para}
            className="group flex min-h-12 min-w-20 flex-col items-center justify-center gap-0.5 text-sm text-muted-foreground data-[status=active]:font-semibold data-[status=active]:text-foreground"
          >
            <span className="rounded-md px-4 py-0.5 group-data-[status=active]:bg-primary group-data-[status=active]:text-primary-foreground">
              <Icone aria-hidden="true" className="size-5" />
            </span>
            {nome}
          </Link>
        ))}
      </nav>
    </div>
  )
}
