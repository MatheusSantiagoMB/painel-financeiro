import { createFileRoute, Outlet, useLocation } from '@tanstack/react-router'
import { AbasDespesas } from '@/componentes/AbasDespesas'
import { EstadoCarregando, EstadoErro } from '@/componentes/Estados'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useContas } from '@/funcionalidades/cadastros/api'
import { acharEu, usePessoas } from '@/funcionalidades/casa/api'
import { ComecarCasa } from '@/funcionalidades/casa/componentes/ComecarCasa'
import { ContextoCasa } from '@/funcionalidades/casa/contexto'

export const Route = createFileRoute('/casa')({ component: Casa })

/** Carrega as pessoas uma vez para todas as telas da casa. */
function Casa() {
  const usuario = useUsuario()
  const pessoas = usePessoas()
  const semConta = useContas(usuario.uid).data?.length === 0
  const { pathname } = useLocation()
  // Só a primeira tela da casa é uma aba de Despesas; as outras têm o próprio título.
  const cabecalho =
    pathname !== '/casa' ? null : semConta ? (
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">Casa</h1>
    ) : (
      <div className="mb-6">
        <AbasDespesas />
      </div>
    )
  if (pessoas.isPending) return <EstadoCarregando oQue="a casa" />
  if (!pessoas.data) return <EstadoErro erro={pessoas.error} aoTentar={() => pessoas.refetch()} />
  const eu = acharEu(pessoas.data, usuario.email)
  if (!eu)
    return (
      <>
        {cabecalho}
        <ComecarCasa pessoas={pessoas.data} usuario={usuario} />
      </>
    )
  return (
    <ContextoCasa value={{ eu, pessoas: pessoas.data }}>
      {cabecalho}
      <Outlet />
    </ContextoCasa>
  )
}
