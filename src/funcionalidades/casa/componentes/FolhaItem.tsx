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
import { useExcluirItem, useRestaurarItem, useSalvarItem } from '../api'
import { type DadosItem, formularioItem, type Item, type Pessoa } from '../esquema'
import { EscolhaDivisao } from './EscolhaDivisao'

type Campos = z.input<typeof formularioItem>

interface Props {
  faturaId: string
  pessoas: Pessoa[]
  item?: Item | undefined
  proximaOrdem: number
  dataInicial: string
  aoFechar: () => void
}

export function FolhaItem(props: Props) {
  const { faturaId, pessoas, item, proximaOrdem, dataInicial, aoFechar } = props
  const [id, setId] = useState(() => item?.id ?? novoId())
  const [ordem, setOrdem] = useState(proximaOrdem)
  const [divisao, setDivisao] = useState(item?.divisao ?? null)
  const [erro, setErro] = useState<unknown>(null)
  const salvar = useSalvarItem(faturaId)
  const excluir = useExcluirItem(faturaId)
  const restaurar = useRestaurarItem(faturaId)
  const {
    register,
    handleSubmit,
    reset,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<Campos, unknown, DadosItem>({
    resolver: zodResolver(formularioItem),
    defaultValues: {
      descricao: item?.descricao ?? '',
      valor: item ? centavosParaCampo(item.valorCentavos) : '',
      data: item?.data ?? dataInicial,
      parcela: item?.parcelaNumero ? `${item.parcelaNumero}/${item.parcelaTotal}` : '',
      credito: (item?.valorCentavos ?? 0) < 0,
    },
  })
  const ocupada = isSubmitting || excluir.isPending

  async function aoEnviar(dados: DadosItem) {
    setErro(null)
    try {
      await salvar.mutateAsync({ id, novo: item ? null : { ordem }, dados, divisao })
      if (item) {
        toast.success('Compra salva')
        aoFechar()
        return
      }
      // Quem copia a fatura impressa lança várias seguidas: a folha continua aberta.
      toast.success(`${dados.descricao} salva. Pode lançar a próxima.`)
      setId(novoId())
      setOrdem((o) => o + 1)
      setDivisao(null)
      reset({ descricao: '', valor: '', data: dados.data, parcela: '', credito: false })
      setFocus('descricao')
    } catch (falha) {
      setErro(falha)
    }
  }

  async function desfazer(excluido: Item) {
    try {
      await restaurar.mutateAsync(excluido)
      toast.success('Compra de volta na fatura')
    } catch (falha) {
      toast.error(`Não voltou. ${mensagemDoErro(falha)}`, {
        action: { label: 'Tentar de novo', onClick: () => desfazer(excluido) },
        duration: Number.POSITIVE_INFINITY,
      })
    }
  }

  async function aoExcluir(alvo: Item) {
    setErro(null)
    try {
      await excluir.mutateAsync(alvo.id)
      toast('Compra excluída da fatura', {
        action: { label: 'Desfazer', onClick: () => desfazer(alvo) },
        duration: 10_000,
      })
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  return (
    <Folha
      titulo={item ? 'Editar compra' : 'Lançar compra'}
      aoFechar={aoFechar}
      ocupada={ocupada}
      aoAbrir={() => setFocus('descricao')}
    >
      <form onSubmit={handleSubmit(aoEnviar)} noValidate className="flex flex-col gap-4">
        <Campo rotulo="Loja" erro={errors.descricao?.message}>
          {(controle) => <Input {...controle} {...register('descricao')} autoComplete="off" />}
        </Campo>
        <Campo rotulo="Valor (R$)" erro={errors.valor?.message}>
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
        <div className="grid grid-cols-2 gap-4">
          <Campo rotulo="Data" erro={errors.data?.message}>
            {(controle) => <Input {...controle} {...register('data')} type="date" />}
          </Campo>
          <Campo rotulo="Parcela (opcional)" erro={errors.parcela?.message}>
            {(controle) => (
              <Input {...controle} {...register('parcela')} placeholder="2/10" autoComplete="off" />
            )}
          </Campo>
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" {...register('credito')} className="size-5 accent-ring" />É estorno
          ou crédito
        </label>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">De quem é</p>
          <EscolhaDivisao
            legenda="De quem é esta compra"
            divisao={divisao}
            pessoas={pessoas}
            aoMudar={setDivisao}
          />
        </div>
        <ErroAoSalvar erro={erro} />
        <div className="flex gap-3">
          {item && (
            <Button
              type="button"
              variant="destructive"
              size="lg"
              className="text-base"
              disabled={ocupada}
              onClick={() => aoExcluir(item)}
            >
              Excluir
            </Button>
          )}
          <Button type="submit" size="lg" className="flex-1 text-base" disabled={ocupada}>
            {isSubmitting ? 'Salvando…' : 'Salvar compra'}
          </Button>
        </div>
      </form>
    </Folha>
  )
}
