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
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select'
import { formatarDinheiro } from '@/dominio/dinheiro'
import { novoId } from '@/lib/firebase'
import { useSalvarMovimento } from '../api'
import { type DadosMovimento, formularioMovimento, type Pessoa } from '../esquema'

interface Props {
  retirar: boolean
  saldoCentavos: number
  hoje: string
  eu: Pessoa
  pessoas: Pessoa[]
  aoFechar: () => void
}

export function FolhaMovimento({ retirar, saldoCentavos, hoje, eu, pessoas, aoFechar }: Props) {
  const [id] = useState(novoId)
  const [erro, setErro] = useState<unknown>(null)
  const salvar = useSalvarMovimento()
  // Quem lança as faturas pode registrar pelos outros; os demais, só o que é seu.
  const quem = eu.lanca ? pessoas.filter((p) => p.ativa) : [eu]
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof formularioMovimento>, unknown, DadosMovimento>({
    resolver: zodResolver(formularioMovimento),
    defaultValues: { valor: '', data: hoje, descricao: '', pessoaId: eu.pessoaId },
  })

  async function aoEnviar(dados: DadosMovimento) {
    // Depois de uma falha, a retirada pode já estar descontada do saldo.
    if (retirar && erro === null && dados.valor > saldoCentavos) {
      setError('valor', { message: `A caixinha tem ${formatarDinheiro(saldoCentavos)}` })
      return
    }
    setErro(null)
    try {
      await salvar.mutateAsync({ id, retirar, dados })
      toast.success(retirar ? 'Retirada registrada' : 'Dinheiro guardado')
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  return (
    <Folha
      titulo={retirar ? 'Retirar da caixinha' : 'Guardar na caixinha'}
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
        <div className="grid grid-cols-2 gap-4">
          <Campo rotulo="Quem" erro={errors.pessoaId?.message}>
            {(controle) => (
              <NativeSelect {...controle} {...register('pessoaId')}>
                {quem.map((p) => (
                  <NativeSelectOption key={p.pessoaId} value={p.pessoaId}>
                    {p.nome}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
          <Campo rotulo="Data" erro={errors.data?.message}>
            {(controle) => <Input {...controle} {...register('data')} type="date" />}
          </Campo>
        </div>
        <Campo rotulo="Para quê (opcional)" erro={errors.descricao?.message}>
          {(controle) => (
            <Input
              {...controle}
              {...register('descricao')}
              placeholder={retirar ? 'Ex.: conserto da pia' : 'Ex.: reserva do mês'}
              autoComplete="off"
            />
          )}
        </Campo>
        <ErroAoSalvar erro={erro} />
        <Button type="submit" size="lg" className="text-base" disabled={isSubmitting}>
          {isSubmitting ? 'Salvando…' : retirar ? 'Retirar' : 'Guardar'}
        </Button>
      </form>
    </Folha>
  )
}
