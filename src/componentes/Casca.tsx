import { Link, type LinkProps, useLocation } from '@tanstack/react-router'
import {
  CreditCard,
  HandCoins,
  House,
  type LucideIcon,
  PiggyBank,
  Plus,
  ReceiptText,
  Settings,
  Wallet,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { SemInternet } from '@/componentes/SemInternet'
import { Button } from '@/componentes/ui/button'
import { NOME_DO_APP } from '@/lib/app'

interface Item {
  para: LinkProps['to']
  nome: string
  Icone: LucideIcon
  /** Os endereços que fazem parte da tela. */
  partes: string[]
  /** Tem o botão de anotar flutuando no celular. O Início tem os dele, dentro da tela. */
  lanca?: boolean
}

// São cinco telas, e só elas. O resto fica dentro de Configurações.
const TELAS: Item[] = [
  { para: '/', nome: 'Início', Icone: House, partes: ['/'] },
  {
    para: '/lancamentos',
    nome: 'Despesas',
    Icone: ReceiptText,
    partes: ['/lancamentos', '/casa', '/fixas'],
    lanca: true,
  },
  { para: '/cartoes', nome: 'Cartões', Icone: CreditCard, partes: ['/cartoes'], lanca: true },
  { para: '/receber', nome: 'A receber', Icone: HandCoins, partes: ['/receber'] },
  { para: '/reserva', nome: 'Reserva', Icone: PiggyBank, partes: ['/reserva'] },
]
const CONFIGURACOES: Item = {
  para: '/configuracoes',
  nome: 'Configurações',
  Icone: Settings,
  partes: [
    '/configuracoes',
    '/acessos',
    '/contas',
    '/categorias',
    '/dados',
    '/importar',
    '/graficos',
    '/patrimonio',
    '/plano',
  ],
}
/** Quem foi convidado e ainda não criou uma conta. "Meu painel" leva à criação dela. */
const SO_CASA: Item[] = [
  { para: '/', nome: 'Meu painel', Icone: Wallet, partes: ['/'] },
  { para: '/casa', nome: 'Casa', Icone: House, partes: ['/casa'], lanca: true },
  CONFIGURACOES,
]

const estaEm = (pathname: string, { partes }: Item) =>
  partes.some((p) => pathname === p || (p !== '/' && pathname.startsWith(`${p}/`)))

interface Props {
  soCasa: boolean
  aoLancar: () => void
  children: ReactNode
}

export function Casca({ soCasa, aoLancar, children }: Props) {
  const { pathname } = useLocation()
  const telas = soCasa ? SO_CASA : TELAS
  const lanca = telas.some((t) => t.lanca && estaEm(pathname, t))
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[16rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r bg-card px-4 py-6 md:flex">
        <p className="px-3 text-lg font-semibold">{NOME_DO_APP}</p>
        <Button onClick={aoLancar} size="lg">
          <Plus aria-hidden="true" className="size-6" />
          Anotar
        </Button>
        <nav aria-label="Principal" className="flex flex-1 flex-col gap-1">
          {(soCasa ? telas : [...telas, CONFIGURACOES]).map((item) => (
            <Link
              key={item.para}
              to={item.para}
              {...ativo(estaEm(pathname, item))}
              className="flex min-h-13 items-center gap-3 rounded-full px-4 text-muted-foreground last:mt-auto hover:bg-muted hover:text-foreground data-ativo:bg-primary data-ativo:font-semibold data-ativo:text-primary-foreground"
            >
              <item.Icone aria-hidden="true" className="size-6" />
              {item.nome}
            </Link>
          ))}
        </nav>
      </aside>

      <main className="mx-auto w-full max-w-4xl px-4 pt-5 pb-48 md:px-10 md:py-10">
        <SemInternet />
        {children}
      </main>

      {lanca && (
        <Button
          size="lg"
          onClick={aoLancar}
          className="fixed right-4 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-10 shadow-[0_6px_20px_-4px_rgb(18_38_45/0.5)] md:hidden"
        >
          <Plus aria-hidden="true" className="size-7" />
          Anotar
        </Button>
      )}
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-card px-1 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] md:hidden"
      >
        {telas.map((item) => (
          <Link
            key={item.para}
            to={item.para}
            {...ativo(estaEm(pathname, item))}
            className="group flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[min(0.875rem,3.9vw)] whitespace-nowrap text-muted-foreground data-ativo:font-semibold data-ativo:text-foreground"
          >
            <span className="rounded-full px-4 py-1 group-data-ativo:bg-primary group-data-ativo:text-primary-foreground">
              <item.Icone aria-hidden="true" className="size-7" />
            </span>
            {item.nome}
          </Link>
        ))}
      </nav>
    </div>
  )
}

/** O item também fica marcado nas telas que estão dentro dele. */
const ativo = (sim: boolean) =>
  sim ? { 'data-ativo': '', 'aria-current': 'page' as const } : { 'aria-current': undefined }
