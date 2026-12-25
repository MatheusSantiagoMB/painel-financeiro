import { createFileRoute, Outlet } from '@tanstack/react-router'
import { EstadoCarregando, EstadoErro } from '@/componentes/Estados'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { acharEu, usePessoas } from '@/funcionalidades/casa/api'
import { ComecarCasa } from '@/funcionalidades/casa/componentes/ComecarCasa'
import { ContextoCasa } from '@/funcionalidades/casa/contexto'

export const Route = createFileRoute('/casa')({ component: Casa })

/** Carrega as pessoas uma vez para todas as telas da casa. */
function Casa() {
  const usuario = useUsuario()
  const pessoas = usePessoas()
  if (pessoas.isPending) return <EstadoCarregando oQue="a casa" />
  if (!pessoas.data) return <EstadoErro erro={pessoas.error} aoTentar={() => pessoas.refetch()} />
  const eu = acharEu(pessoas.data, usuario.email)
  if (!eu) return <ComecarCasa pessoas={pessoas.data} usuario={usuario} />
  return (
    <ContextoCasa value={{ eu, pessoas: pessoas.data }}>
      <Outlet />
    </ContextoCasa>
  )
}
