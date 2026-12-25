import { createRootRoute, type ErrorComponentProps, Link, Outlet } from '@tanstack/react-router'
import { Casca } from '@/componentes/Casca'
import { TelaDeAviso } from '@/componentes/TelaDeAviso'
import { Button } from '@/componentes/ui/button'
import { Portao } from '@/funcionalidades/acesso/componentes/Portao'

export const Route = createRootRoute({
  component: Raiz,
  errorComponent: Erro,
  notFoundComponent: NaoEncontrada,
})

function Raiz() {
  return (
    <Portao>
      <Casca>
        <Outlet />
      </Casca>
    </Portao>
  )
}

function Erro({ reset }: ErrorComponentProps) {
  return (
    <TelaDeAviso titulo="Esta tela falhou">
      <p className="text-muted-foreground">Seus dados não foram alterados. Abra a tela de novo.</p>
      <Button className="self-start" onClick={reset}>
        Tentar de novo
      </Button>
    </TelaDeAviso>
  )
}

function NaoEncontrada() {
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="text-3xl font-bold">Página não encontrada</h1>
      <p className="text-muted-foreground">O endereço não corresponde a nenhuma tela do app.</p>
      <Button asChild>
        <Link to="/">Ir para o painel</Link>
      </Button>
    </div>
  )
}
