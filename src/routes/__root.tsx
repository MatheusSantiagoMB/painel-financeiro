import { createRootRoute, type ErrorComponentProps, Link, Outlet } from '@tanstack/react-router'
import { useState } from 'react'
import { Avisos } from '@/componentes/Avisos'
import { Carregando } from '@/componentes/Carregando'
import { Casca } from '@/componentes/Casca'
import { EstadoErro } from '@/componentes/Estados'
import { TelaDeAviso } from '@/componentes/TelaDeAviso'
import { Button } from '@/componentes/ui/button'
import { Portao } from '@/funcionalidades/acesso/componentes/Portao'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useCategorias, useContas } from '@/funcionalidades/cadastros/api'
import { PrimeiroAcesso } from '@/funcionalidades/cadastros/componentes/PrimeiroAcesso'
import { FolhaLancamento } from '@/funcionalidades/lancamentos/componentes/FolhaLancamento'
import { dataDeHoje } from '@/lib/agora'

export const Route = createRootRoute({
  component: Raiz,
  errorComponent: Erro,
  notFoundComponent: NaoEncontrada,
})

function Raiz() {
  return (
    <Portao>
      <App />
      <Avisos />
    </Portao>
  )
}

/** Contas e categorias são poucas e todas as telas usam: carregam uma vez, antes de abrir. */
function App() {
  const { uid } = useUsuario()
  const contas = useContas(uid)
  const categorias = useCategorias(uid)
  const [lancando, setLancando] = useState(false)

  if (!contas.data || !categorias.data) {
    const erro = contas.error ?? categorias.error
    if (!erro) return <Carregando />
    return (
      <TelaDeAviso titulo="Não consegui abrir seus dados">
        <EstadoErro
          erro={erro}
          aoTentar={() => {
            contas.refetch()
            categorias.refetch()
          }}
        />
      </TelaDeAviso>
    )
  }
  if (contas.data.length === 0) return <PrimeiroAcesso uid={uid} />

  return (
    <Casca aoLancar={() => setLancando(true)}>
      <Outlet />
      {lancando && (
        <FolhaLancamento
          uid={uid}
          hoje={dataDeHoje()}
          contas={contas.data}
          categorias={categorias.data}
          aoFechar={() => setLancando(false)}
        />
      )}
    </Casca>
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
        <Link to="/">Ir para o início</Link>
      </Button>
    </div>
  )
}
