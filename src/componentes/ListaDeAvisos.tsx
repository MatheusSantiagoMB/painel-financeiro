import { BellRing } from 'lucide-react'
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

export function ListaDeAvisos({ avisos }: { avisos: Aviso[] }) {
  if (avisos.length === 0) return null
  return (
    <section aria-label="Avisos" className="rounded-2xl bg-aviso px-4 py-1.5">
      <ul>
        {avisos.map((aviso) => (
          <li
            key={`${aviso.tipo}-${'nome' in aviso ? aviso.nome : ''}`}
            className="flex items-start gap-3 py-2.5"
          >
            <BellRing aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-destructive" />
            <span>{texto(aviso)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
