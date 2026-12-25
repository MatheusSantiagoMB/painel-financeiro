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
  aoFechar: () => void
}

export function FolhaMovimentoDaMeta({
  uid,
  hoje,
  meta,
  retirar,
  guardadoCentavos,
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
    defaultValues: { valor: '', data: hoje },
  })

  async function aoEnviar(dados: DadosMovimentoDaMeta) {
    // Depois de uma falha, a retirada pode já estar descontada.
    if (retirar && erro === null && dados.valor > guardadoCentavos) {
      setError('valor', { message: `A meta tem ${formatarDinheiro(guardadoCentavos)}` })
      return
    }
    setErro(null)
    try {
      await movimentar.mutateAsync({ metaId: meta.id, id, retirar, dados })
      toast.success(retirar ? 'Retirada registrada' : 'Dinheiro guardado')
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  return (
    <Folha
      titulo={`${retirar ? 'Retirar de' : 'Guardar em'} ${meta.nome}`}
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
        <p className="text-sm text-muted-foreground">
          É só uma anotação: o saldo das suas contas não muda.
        </p>
        <ErroAoSalvar erro={erro} />
        <Button type="submit" size="lg" className="text-base" disabled={isSubmitting}>
          {isSubmitting ? 'Salvando…' : retirar ? 'Retirar' : 'Guardar'}
        </Button>
      </form>
    </Folha>
  )
}
