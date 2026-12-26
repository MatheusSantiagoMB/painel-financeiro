import type { ReactNode } from 'react'

interface Props {
  titulo: string
  children: ReactNode
}

/** Página inteira para os momentos em que o app não pode abrir: login, erro, acesso negado. */
export function TelaDeAviso({ titulo, children }: Props) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">{titulo}</h1>
      {children}
    </main>
  )
}
