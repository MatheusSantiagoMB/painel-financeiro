import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import { Campo } from '@/componentes/Campo'
import { ErroAoSalvar } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { Input } from '@/componentes/ui/input'
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select'
import { centavosParaCampo } from '@/dominio/dinheiro'
import { novoId } from '@/lib/firebase'
import { type Conta, type DadosConta, formularioConta, TIPOS_DE_CONTA } from '../esquema'

type Campos = z.input<typeof formularioConta>

interface Props {
  conta?: Conta | undefined
  textoDoBotao: string
  /** Só termina quando o servidor confirmou. Se falhar, o que foi digitado continua na tela. */
  aoSalvar: (id: string, dados: DadosConta) => Promise<unknown>
}

export function FormularioConta({ conta, textoDoBotao, aoSalvar }: Props) {
  // O mesmo id em toda tentativa: tentar de novo não cria uma segunda conta.
  const [id] = useState(() => conta?.id ?? novoId())
  const [erro, setErro] = useState<unknown>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Campos, unknown, DadosConta>({
    resolver: zodResolver(formularioConta),
    defaultValues: {
      nome: conta?.nome ?? '',
      tipo: TIPOS_DE_CONTA.find((t) => t.valor === conta?.tipo)?.valor ?? 'corrente',
      saldo: conta ? centavosParaCampo(conta.saldoInicialCentavos) : '',
      negativo: (conta?.saldoInicialCentavos ?? 0) < 0,
    },
  })

  async function salvar(dados: DadosConta) {
    setErro(null)
    try {
      await aoSalvar(id, dados)
    } catch (falha) {
      setErro(falha)
    }
  }

  return (
    <form onSubmit={handleSubmit(salvar)} noValidate className="flex flex-col gap-5">
      <Campo rotulo="Nome da conta" erro={errors.nome?.message}>
        {(controle) => (
          <Input {...controle} {...register('nome')} placeholder="Ex.: Nubank" autoComplete="off" />
        )}
      </Campo>
      <Campo rotulo="Tipo" erro={errors.tipo?.message}>
        {(controle) => (
          <NativeSelect {...controle} {...register('tipo')}>
            {TIPOS_DE_CONTA.map(({ valor, nome }) => (
              <NativeSelectOption key={valor} value={valor}>
                {nome}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </Campo>
      <Campo
        rotulo="Saldo inicial (R$)"
        erro={errors.saldo?.message}
        ajuda="Quanto havia na conta antes do primeiro lançamento que você vai registrar."
      >
        {(controle) => (
          <Input
            {...controle}
            {...register('saldo')}
            inputMode="decimal"
            placeholder="0,00"
            autoComplete="off"
            className="tabular-nums"
          />
        )}
      </Campo>
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input type="checkbox" {...register('negativo')} className="size-5 accent-ring" />
        Esse saldo é negativo
      </label>
      <ErroAoSalvar erro={erro} />
      <Button type="submit" size="lg" className="text-base" disabled={isSubmitting}>
        {isSubmitting ? 'Salvando…' : textoDoBotao}
      </Button>
    </form>
  )
}
