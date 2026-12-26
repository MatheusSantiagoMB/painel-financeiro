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
import { novoId } from '@/lib/firebase'
import { useSalvarRecebimento } from '../api'
import { type DadosRecebimento, type Devedor, formularioRecebimento } from '../esquema'

interface Props {
  uid: string
  hoje: string
  devedor: Devedor
  /** O que falta do mês mais antigo: é o que a pessoa costuma pagar. */
  sugeridoCentavos: number | undefined
  aoFechar: () => void
}

export function FolhaRecebimento({ uid, hoje, devedor, sugeridoCentavos, aoFechar }: Props) {
  const [id] = useState(novoId)
  const [erro, setErro] = useState<unknown>(null)
  const salvar = useSalvarRecebimento(uid)
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof formularioRecebimento>, unknown, DadosRecebimento>({
    resolver: zodResolver(formularioRecebimento),
    defaultValues: {
      valor: sugeridoCentavos ? centavosParaCampo(sugeridoCentavos) : '',
      data: hoje,
    },
  })

  async function aoEnviar(dados: DadosRecebimento) {
    setErro(null)
    try {
      await salvar.mutateAsync({ id, devedorId: devedor.id, novo: true, dados })
      toast.success('Pagamento anotado')
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  return (
    <Folha
      titulo={`Recebi de ${devedor.nome}`}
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
          Não conta como entrada e não muda o saldo das suas contas: é dinheiro que só passa por
          você.
        </p>
        <ErroAoSalvar erro={erro} />
        <Button type="submit" size="lg" className="text-base" disabled={isSubmitting}>
          {isSubmitting ? 'Salvando…' : 'Anotar pagamento'}
        </Button>
      </form>
    </Folha>
  )
}
