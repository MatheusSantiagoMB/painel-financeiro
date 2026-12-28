import { Link } from '@tanstack/react-router'

const ABAS = [
  { para: '/lancamentos', nome: 'Pessoais' },
  { para: '/casa', nome: 'Da casa' },
  { para: '/fixas', nome: 'Fixas' },
] as const

/** O título e as três partes de Despesas. */
export function AbasDespesas() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-3xl font-semibold tracking-tight">Despesas</h1>
      <nav aria-label="Partes de Despesas" className="flex rounded-full bg-muted p-1 sm:max-w-sm">
        {ABAS.map(({ para, nome }) => (
          <Link
            key={para}
            to={para}
            className="grid min-h-12 flex-1 place-items-center rounded-full text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring data-[status=active]:bg-primary data-[status=active]:font-semibold data-[status=active]:text-primary-foreground"
          >
            {nome}
          </Link>
        ))}
      </nav>
    </div>
  )
}
