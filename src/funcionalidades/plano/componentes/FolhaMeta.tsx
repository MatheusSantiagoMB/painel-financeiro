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
import { centavosParaCampo } from '@/dominio/dinheiro'
import { mensagemDoErro } from '@/lib/erros'
import { novoId } from '@/lib/firebase'
import { useExcluirMeta, useSalvarMeta } from '../api'
import { type DadosMeta, formularioMeta, type Meta } from '../esquema'

interface Props {
  uid: string
  mes: string
  atual?: Meta | undefined
  /** A reserva de emergência é uma só e já tem nome. */
  reserva?: boolean
  aoFechar: () => void
}

export function FolhaMeta({ uid, mes, atual, reserva = false, aoFechar }: Props) {
  const [id] = useState(() => atual?.id ?? (reserva ? 'reserva' : novoId()))
  const [erro, setErro] = useState<unknown>(null)
  const [confirmando, setConfirmando] = useState(false)
  const salvar = useSalvarMeta(uid)
  const excluir = useExcluirMeta(uid)
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof formularioMeta>, unknown, DadosMeta>({
    resolver: zodResolver(formularioMeta),
    defaultValues: {
      nome: atual?.nome ?? (reserva ? 'Reserva de emergência' : ''),
      alvo: atual ? centavosParaCampo(atual.alvoCentavos) : '',
      prazo: atual?.prazo ?? '',
    },
  })
  const ocupada = isSubmitting || excluir.isPending

  async function aoEnviar(dados: DadosMeta) {
    setErro(null)
    try {
      await salvar.mutateAsync({ id, nova: !atual, dados })
      toast.success('Meta salva')
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  async function aoExcluir() {
    if (!atual) return
    try {
      await excluir.mutateAsync(id)
      toast.success('Meta excluída')
      aoFechar()
    } catch (falha) {
      toast.error(`Não foi excluída. ${mensagemDoErro(falha)}`)
    }
  }

  return (
    <Folha
      titulo={reserva ? 'Meta da reserva' : atual ? 'Editar meta' : 'Nova meta'}
      aoFechar={aoFechar}
      ocupada={ocupada}
      aoAbrir={() => setFocus(reserva ? 'alvo' : 'nome')}
    >
      <form onSubmit={handleSubmit(aoEnviar)} noValidate className="flex flex-col gap-4">
        {!reserva && (
          <Campo rotulo="Nome" erro={errors.nome?.message}>
            {(controle) => (
              <Input
                {...controle}
                {...register('nome')}
                placeholder="Ex.: viagem"
                autoComplete="off"
              />
            )}
          </Campo>
        )}
        <Campo rotulo="Quanto quer juntar (R$)" erro={errors.alvo?.message}>
          {(controle) => (
            <Input
              {...controle}
              {...register('alvo')}
              inputMode="decimal"
              placeholder="0,00"
              autoComplete="off"
              className="tabular-nums"
            />
          )}
        </Campo>
        <Campo
          rotulo="Até quando (opcional)"
          ajuda="Com um prazo, o app diz quanto guardar por mês."
          erro={errors.prazo?.message}
        >
          {(controle) => (
            <Input
              {...controle}
              {...register('prazo')}
              type="month"
              min={mes}
              placeholder="2028-09"
            />
          )}
        </Campo>
        <ErroAoSalvar erro={erro} />
        <Button type="submit" size="lg" className="text-base" disabled={ocupada}>
          {isSubmitting ? 'Salvando…' : 'Salvar meta'}
        </Button>
        {atual && (
          <Button
            type="button"
            variant={confirmando ? 'destructive' : 'outline'}
            disabled={ocupada}
            onClick={() => (confirmando ? aoExcluir() : setConfirmando(true))}
          >
            {confirmando
              ? `Confirmar: excluir a ${reserva ? 'reserva' : 'meta'} e o histórico`
              : `Excluir ${reserva ? 'reserva' : 'meta'}`}
          </Button>
        )}
      </form>
    </Folha>
  )
}
