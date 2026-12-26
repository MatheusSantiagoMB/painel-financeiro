import { createFileRoute, Link } from '@tanstack/react-router'
import { EstadoCarregando, EstadoErro, EstadoVazio } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { useFaturas } from '@/funcionalidades/casa/api'
import { NovaFatura } from '@/funcionalidades/casa/componentes/NovaFatura'
import { useCasa } from '@/funcionalidades/casa/contexto'

export const Route = createFileRoute('/casa/nova')({ component: Nova })

function Nova() {
  const { eu, pessoas } = useCasa()
  const faturas = useFaturas()
  const navegar = Route.useNavigate()
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <Link to="/casa" className="flex min-h-11 items-center self-start underline">
        Voltar para a casa
      </Link>
      <h1 className="-mt-4 text-3xl font-semibold tracking-tight">Nova fatura</h1>
      {!eu.lanca ? (
        <EstadoVazio
          acao={
            <Button asChild>
              <Link to="/casa">Ver as faturas</Link>
            </Button>
          }
        >
          Só quem cuida das faturas da casa pode lançar uma nova.
        </EstadoVazio>
      ) : faturas.isPending ? (
        <EstadoCarregando oQue="faturas" />
      ) : faturas.isError ? (
        <EstadoErro erro={faturas.error} aoTentar={() => faturas.refetch()} />
      ) : (
        <NovaFatura
          pessoas={pessoas}
          faturas={faturas.data}
          aoCriar={(faturaId) => navegar({ to: '/casa/fatura/$faturaId', params: { faturaId } })}
        />
      )}
    </div>
  )
}
