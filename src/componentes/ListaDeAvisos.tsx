import { Link, type LinkProps } from '@tanstack/react-router'
import { BellRing, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Dinheiro } from '@/componentes/Dinheiro'
import type { Aviso } from '@/dominio/avisos'
import { formatarDia } from '@/dominio/datas'

function texto(aviso: Aviso): ReactNode {
  const valor = <Dinheiro centavos={aviso.centavos} className="font-semibold" />
  switch (aviso.tipo) {
    case 'atrasado':
      return (
        <>
          {aviso.nome} está com {valor} em atraso.
        </>
      )
    case 'cobrar':
      return (
        <>
          {aviso.nome} te deve {valor} neste mês.
        </>
      )
    case 'fatura':
      return aviso.vencida ? (
        <>
          A fatura {aviso.nome} venceu em {formatarDia(aviso.vence)} e faltam {valor}.
        </>
      ) : (
        <>
          A fatura {aviso.nome} vence em {formatarDia(aviso.vence)}: {valor}.
        </>
      )
    case 'limite':
      return (
        <>
          {aviso.nome}: {aviso.percentual}% do limite usado. Restam {valor}.
        </>
      )
    case 'vence':
      return (
        <>
          {aviso.quantos === 1 ? 'Um gasto fixo vence' : `${aviso.quantos} gastos fixos vencem`} em
          até 3 dias: {valor}.
        </>
      )
  }
}

/** Onde a pessoa resolve cada aviso. */
const ONDE: Record<Aviso['tipo'], LinkProps['to']> = {
  atrasado: '/receber',
  cobrar: '/receber',
  fatura: '/cartoes',
  limite: '/cartoes',
  vence: '/fixas',
}

export function ListaDeAvisos({ avisos }: { avisos: Aviso[] }) {
  if (avisos.length === 0) return null
  return (
    <section
      aria-labelledby="avisos"
      className="rounded-3xl border border-destructive/40 bg-aviso px-4 py-4"
    >
      <h2 id="avisos" className="flex items-center gap-2 text-lg font-semibold text-destructive">
        <BellRing aria-hidden="true" className="size-6 shrink-0" />
        Avisos
      </h2>
      <ul>
        {avisos.map((aviso) => (
          <li key={`${aviso.tipo}-${'nome' in aviso ? aviso.nome : ''}`}>
            <Link
              to={ONDE[aviso.tipo]}
              className="-mx-2 flex min-h-14 items-center gap-3 rounded-2xl px-2 py-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
            >
              <span className="min-w-0 flex-1">{texto(aviso)}</span>
              <ChevronRight aria-hidden="true" className="size-6 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
