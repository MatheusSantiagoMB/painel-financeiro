import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { Desatualizado, EstadoCarregando, EstadoErro, EstadoVazio } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useDevedores } from '@/funcionalidades/devedores/api'
import { FichaDoDevedor } from '@/funcionalidades/devedores/componentes/FichaDoDevedor'
import { FolhaDevedor } from '@/funcionalidades/devedores/componentes/FolhaDevedor'
import { dataDeHoje } from '@/lib/agora'

export const Route = createFileRoute('/te-deve')({ component: TeDeve })

function TeDeve() {
  const { uid } = useUsuario()
  const devedores = useDevedores(uid)
  const [nova, setNova] = useState(false)

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Te deve</h1>
        <BotaoOlho />
      </div>
      {/* Com dados na tela, a falha vira aviso, para não fechar uma folha aberta. */}
      {devedores.data && devedores.isError && (
        <Desatualizado aoTentar={() => devedores.refetch()} />
      )}
      {!devedores.data ? (
        devedores.isError ? (
          <EstadoErro erro={devedores.error} aoTentar={() => devedores.refetch()} />
        ) : (
          <EstadoCarregando oQue="quem te deve" />
        )
      ) : devedores.data.length === 0 ? (
        <EstadoVazio acao={<Button onClick={() => setNova(true)}>Adicionar pessoa</Button>}>
          Alguém usa seu cartão e paga depois? Anote aqui. Nada disso entra nos seus gastos nem no
          seu teto.
        </EstadoVazio>
      ) : (
        <>
          <p className="-mt-5 max-w-prose text-muted-foreground">
            Não entra nos seus gastos nem no seu teto.
          </p>
          <div className="flex flex-col gap-10">
            {devedores.data.map((d) => (
              <FichaDoDevedor key={d.id} uid={uid} hoje={dataDeHoje()} devedor={d} />
            ))}
          </div>
          <Button variant="outline" className="self-start" onClick={() => setNova(true)}>
            Adicionar outra pessoa
          </Button>
        </>
      )}
      {nova && <FolhaDevedor uid={uid} aoFechar={() => setNova(false)} />}
    </div>
  )
}
