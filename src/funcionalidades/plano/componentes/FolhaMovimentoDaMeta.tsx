import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { Campo } from '@/componentes/Campo'
import { ErroAoSalvar } from '@/componentes/Estados'
import { Folha } from '@/componentes/Folha'
import { Button } from '@/componentes/ui/button'
import { Input } from '@/componentes/ui/input'
import { formatarDinheiro } from '@/dominio/dinheiro'
import { novoId } from '@/lib/firebase'
import { useMovimentar } from '../api'
import { type DadosMovimentoDaMeta, formularioMovimentoDaMeta, type Meta } from '../esquema'

interface Props {
  uid: string
  hoje: string
  meta: Meta
  retirar: boolean
  guardadoCentavos: number
  /** Na reserva, o depósito pode sair do dinheiro do mês, e a retirada, voltar para ele. */
  reserva: boolean
  aoFechar: () => void
}

export function FolhaMovimentoDaMeta({
  uid,
  hoje,
  meta,
  retirar,
  guardadoCentavos,
  reserva,
  aoFechar,
}: Props) {
  const [id] = useState(novoId)
  const [erro, setErro] = useState<unknown>(null)
  const movimentar = useMovimentar(uid)
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof formularioMovimentoDaMeta>, unknown, DadosMovimentoDaMeta>({
    resolver: zodResolver(formularioMovimentoDaMeta),
    // O primeiro depósito costuma ser o que a pessoa já tinha guardado.
    defaultValues: {
      valor: '',
      data: hoje,
      doSalario: reserva && !retirar && guardadoCentavos > 0,
    },
  })

  async function aoEnviar(dados: DadosMovimentoDaMeta) {
    // Depois de uma falha, a retirada pode já estar descontada.
    if (retirar && erro === null && dados.valor > guardadoCentavos) {
      setError('valor', { message: `Há ${formatarDinheiro(guardadoCentavos)} guardados` })
      return
    }
    setErro(null)
    try {
      await movimentar.mutateAsync({ metaId: meta.id, id, retirar, dados })
      toast.success(retirar ? 'Retirada registrada' : 'Depósito registrado')
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  return (
    <Folha
      titulo={`${retirar ? 'Retirar de' : 'Depositar em'} ${meta.nome}`}
      aoFechar={aoFechar}
      ocupada={isSubmitting}
      aoAbrir={() => setFocus('valor')}
    >
      <form onSubmit={handleSubmit(aoEnviar)} noValidate className="flex flex-col gap-4">
        <Campo rotulo="Valor (R$)" erro={errors.valor?.message}>
          {(controle) => (
            <Input
              {...controle}
              {...register('valor')}
              inputMode="decimal"
              placeholder="0,00"
              autoComplete="off"
              className="h-14 text-2xl font-semibold tabular-nums"
            />
          )}
        </Campo>
        <Campo rotulo="Data" erro={errors.data?.message}>
          {(controle) => <Input {...controle} {...register('data')} type="date" />}
        </Campo>
        {reserva && (
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              {...register('doSalario')}
              className="size-5 shrink-0 accent-ring"
            />
            {retirar
              ? 'Somar ao que tenho para gastar no mês'
              : 'Tirar do que tenho para gastar no mês'}
          </label>
        )}
        <p className="text-sm text-muted-foreground">
          É só uma anotação: o saldo das suas contas não muda.
        </p>
        <ErroAoSalvar erro={erro} />
        <Button type="submit" size="lg" className="text-base" disabled={isSubmitting}>
          {isSubmitting ? 'Salvando…' : retirar ? 'Retirar' : 'Depositar'}
        </Button>
      </form>
    </Folha>
  )
}
