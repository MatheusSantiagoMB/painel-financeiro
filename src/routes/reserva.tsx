import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { Desatualizado, EstadoCarregando, EstadoErro, EstadoVazio } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { mesDaData } from '@/dominio/datas'
import { acharReserva } from '@/dominio/resumoDoMes'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useMetas } from '@/funcionalidades/plano/api'
import { CartaoDaMeta } from '@/funcionalidades/plano/componentes/CartaoDaMeta'
import { FolhaMeta } from '@/funcionalidades/plano/componentes/FolhaMeta'
import { dataDeHoje } from '@/lib/agora'

export const Route = createFileRoute('/reserva')({ component: Reserva })

function Reserva() {
  const { uid } = useUsuario()
  const hoje = dataDeHoje()
  const metas = useMetas(uid)
  const [criando, setCriando] = useState(false)
  const reserva = acharReserva(metas.data ?? [])

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Reserva de emergência</h1>
        <BotaoOlho />
      </div>
      {/* Com dados na tela, a falha vira aviso, para não fechar uma folha aberta. */}
      {metas.data && metas.isError && <Desatualizado aoTentar={() => metas.refetch()} />}
      {!metas.data ? (
        metas.isError ? (
          <EstadoErro erro={metas.error} aoTentar={() => metas.refetch()} />
        ) : (
          <EstadoCarregando oQue="a reserva" />
        )
      ) : reserva ? (
        <CartaoDaMeta uid={uid} hoje={hoje} meta={reserva} reserva />
      ) : (
        <EstadoVazio acao={<Button onClick={() => setCriando(true)}>Definir a meta</Button>}>
          É a sua caixinha para imprevistos, separada do dinheiro do mês. Diga quanto quer juntar e
          registre cada depósito e retirada.
        </EstadoVazio>
      )}
      {criando && (
        <FolhaMeta uid={uid} mes={mesDaData(hoje)} reserva aoFechar={() => setCriando(false)} />
      )}
    </div>
  )
}
