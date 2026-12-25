import { usePrimeiroAcesso } from '../api'
import { FormularioConta } from './FormularioConta'

export function PrimeiroAcesso({ uid }: { uid: string }) {
  const comecar = usePrimeiroAcesso(uid)
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-5 py-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Comece pela sua conta principal</h1>
        <p className="text-lg text-muted-foreground">
          É dela que saem os gastos do dia a dia. As categorias mais comuns, como Mercado e
          Transporte, já vêm prontas, e tudo pode ser mudado depois.
        </p>
      </div>
      <FormularioConta
        textoDoBotao="Criar conta"
        aoSalvar={(id, dados) => comecar.mutateAsync({ id, dados })}
      />
    </main>
  )
}
