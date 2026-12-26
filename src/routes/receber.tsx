import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { Desatualizado, EstadoCarregando, EstadoErro, EstadoVazio } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useCategorias, useContas } from '@/funcionalidades/cadastros/api'
import { useDevedores } from '@/funcionalidades/devedores/api'
import { FichaDoDevedor } from '@/funcionalidades/devedores/componentes/FichaDoDevedor'
import { FolhaDevedor } from '@/funcionalidades/devedores/componentes/FolhaDevedor'
import { dataDeHoje } from '@/lib/agora'

export const Route = createFileRoute('/receber')({ component: Receber })

function Receber() {
  const { uid } = useUsuario()
  const contas = useContas(uid).data ?? []
  const categorias = useCategorias(uid).data ?? []
  const devedores = useDevedores(uid)
  const [nova, setNova] = useState(false)

  return (
    <div className="flex max-w-2xl flex-col gap-7">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Valores a receber</h1>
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
          <EstadoCarregando oQue="os valores a receber" />
        )
      ) : devedores.data.length === 0 ? (
        <EstadoVazio acao={<Button onClick={() => setNova(true)}>Adicionar pessoa</Button>}>
          Alguém usa seu cartão e paga depois? Anote aqui. Nada disso conta como gasto seu.
        </EstadoVazio>
      ) : (
        <>
          <p className="-mt-4 max-w-prose text-muted-foreground">
            O que outras pessoas te devem. Nada disso conta como gasto seu.
          </p>
          <div className="flex flex-col gap-5">
            {devedores.data.map((d) => (
              <FichaDoDevedor
                key={d.id}
                uid={uid}
                hoje={dataDeHoje()}
                devedor={d}
                pessoas={devedores.data}
                contas={contas}
                categorias={categorias}
              />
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
