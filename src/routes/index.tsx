import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({ component: Painel })

function Painel() {
  return (
    <div className="flex max-w-prose flex-col gap-4">
      <h1 className="text-3xl font-bold">Painel em construção</h1>
      <p className="text-lg text-muted-foreground">
        Ainda não há números para mostrar. O cadastro de contas e o registro de gastos são a próxima
        etapa, e o resumo do mês vai aparecer aqui.
      </p>
    </div>
  )
}
