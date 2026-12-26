import type { ReactNode } from 'react'
import { usePrimeiroAcesso } from '../api'
import { FormularioConta } from './FormularioConta'

interface Props {
  uid: string
  /** Outro caminho, para quem só usa a área da casa. */
  alternativa?: ReactNode
}

export function PrimeiroAcesso({ uid, alternativa }: Props) {
  const comecar = usePrimeiroAcesso(uid)
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-5 py-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Comece pela sua conta principal</h1>
        <p className="text-lg text-muted-foreground">
          É dela que saem os gastos do dia a dia. As categorias mais comuns, como Mercado e
          Transporte, já vêm prontas, e tudo pode ser mudado depois.
        </p>
        <p className="text-muted-foreground">
          Este painel é só seu: quem mais usa o app não vê suas contas, seus gastos nem suas metas.
        </p>
      </div>
      <FormularioConta
        textoDoBotao="Criar conta"
        aoSalvar={(id, dados) => comecar.mutateAsync({ id, dados })}
      />
      {alternativa}
    </main>
  )
}
