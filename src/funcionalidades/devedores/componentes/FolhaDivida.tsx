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
import { formatarMes, somarMesesAoMes } from '@/dominio/datas'
import { centavosParaCampo } from '@/dominio/dinheiro'
import { mensagemDoErro } from '@/lib/erros'
import { novoId } from '@/lib/firebase'
import { useExcluirAnotacao, useSalvarDivida } from '../api'
import { type DadosDivida, type Devedor, type Divida, formularioDivida } from '../esquema'

interface Props {
  uid: string
  mesAtual: string
  devedor: Devedor
  atual?: Divida | undefined
  aoFechar: () => void
}

export function FolhaDivida({ uid, mesAtual, devedor, atual, aoFechar }: Props) {
  const [id] = useState(() => atual?.id ?? novoId())
  const [erro, setErro] = useState<unknown>(null)
  const salvar = useSalvarDivida(uid)
  const excluir = useExcluirAnotacao(uid)
  const meses = [-1, 0, 1, 2].map((n) => somarMesesAoMes(mesAtual, n))
  if (atual && !meses.includes(atual.primeiroMes)) meses.unshift(atual.primeiroMes)
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof formularioDivida>, unknown, DadosDivida>({
    resolver: zodResolver(formularioDivida),
    defaultValues: {
      descricao: atual?.descricao ?? '',
      valor: atual ? centavosParaCampo(atual.valorCentavos) : '',
      // O que se compra hoje costuma vir na fatura do mês que vem.
      primeiroMes: atual?.primeiroMes ?? somarMesesAoMes(mesAtual, 1),
      vezes: String(atual?.vezes ?? 1),
    },
  })
  const ocupada = isSubmitting || excluir.isPending

  async function aoEnviar(dados: DadosDivida) {
    setErro(null)
    try {
      await salvar.mutateAsync({ id, devedorId: devedor.id, novo: !atual, dados })
      toast.success('Compra anotada')
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  async function aoExcluir() {
    try {
      await excluir.mutateAsync({ nome: 'dividas', id })
      toast.success('Compra excluída')
      aoFechar()
    } catch (falha) {
      toast.error(`Não foi excluída. ${mensagemDoErro(falha)}`)
    }
  }

  return (
    <Folha
      titulo={atual ? 'Editar compra' : `Compra de ${devedor.nome}`}
      aoFechar={aoFechar}
      ocupada={ocupada}
      aoAbrir={() => setFocus('descricao')}
    >
      <form onSubmit={handleSubmit(aoEnviar)} noValidate className="flex flex-col gap-4">
        <Campo rotulo="O que foi" erro={errors.descricao?.message}>
          {(controle) => (
            <Input
              {...controle}
              {...register('descricao')}
              placeholder="Ex.: passagem"
              autoComplete="off"
            />
          )}
        </Campo>
        <div className="grid grid-cols-2 gap-4">
          <Campo rotulo="Valor da parcela (R$)" erro={errors.valor?.message}>
            {(controle) => (
              <Input
                {...controle}
                {...register('valor')}
                inputMode="decimal"
                placeholder="0,00"
                autoComplete="off"
                className="tabular-nums"
              />
            )}
          </Campo>
          <Campo rotulo="Quantas parcelas" erro={errors.vezes?.message}>
            {(controle) => (
              <Input {...controle} {...register('vezes')} inputMode="numeric" autoComplete="off" />
            )}
          </Campo>
        </div>
        <Campo
          rotulo="Primeira fatura"
          ajuda="Se a compra já está no meio, conte só as parcelas que faltam."
          erro={errors.primeiroMes?.message}
        >
          {(controle) => (
            <NativeSelect {...controle} {...register('primeiroMes')}>
              {meses.map((mes) => (
                <NativeSelectOption key={mes} value={mes}>
                  {formatarMes(mes)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
        <ErroAoSalvar erro={erro} />
        <Button type="submit" size="lg" className="text-base" disabled={ocupada}>
          {isSubmitting ? 'Salvando…' : 'Salvar compra'}
        </Button>
        {atual && (
          <Button type="button" variant="ghost" disabled={ocupada} onClick={aoExcluir}>
            Excluir compra
          </Button>
        )}
      </form>
    </Folha>
  )
}
