import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { Campo } from '@/componentes/Campo'
import { Dinheiro } from '@/componentes/Dinheiro'
import { ErroAoSalvar } from '@/componentes/Estados'
import { Folha } from '@/componentes/Folha'
import { Button } from '@/componentes/ui/button'
import { Input } from '@/componentes/ui/input'
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select'
import { partesDaDespesa } from '@/dominio/casa'
import { dataValida, mesDaData } from '@/dominio/datas'
import { centavosParaCampo, lerDinheiro } from '@/dominio/dinheiro'
import { mensagemDoErro } from '@/lib/erros'
import { novoId } from '@/lib/firebase'
import { aindaVaiAoPainel, useExcluirDespesa, useSalvarDespesa } from '../api'
import {
  CATEGORIAS_DA_CASA,
  type DadosDespesa,
  type Despesa,
  formularioDespesa,
  type Pessoa,
} from '../esquema'
import { EscolhaDivisao } from './EscolhaDivisao'

interface Props {
  hoje: string
  eu: Pessoa
  pessoas: Pessoa[]
  atual?: Despesa | undefined
  aoFechar: () => void
}

export function FolhaDespesa({ hoje, eu, pessoas, atual, aoFechar }: Props) {
  const [id] = useState(() => atual?.id ?? novoId())
  const [divisao, setDivisao] = useState<string[] | null>(atual?.divisao ?? null)
  const [semResponsavel, setSemResponsavel] = useState(false)
  const [erro, setErro] = useState<unknown>(null)
  const [confirmando, setConfirmando] = useState(false)
  const salvar = useSalvarDespesa()
  const excluir = useExcluirDespesa()
  const {
    register,
    handleSubmit,
    watch,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof formularioDespesa>, unknown, DadosDespesa>({
    resolver: zodResolver(formularioDespesa),
    defaultValues: {
      nome: atual?.nome ?? '',
      valor: atual ? centavosParaCampo(atual.valorCentavos) : '',
      data: atual?.data ?? hoje,
      categoria: atual?.categoria ?? 'contas-da-casa',
    },
  })
  const ocupada = isSubmitting || excluir.isPending
  const valorCentavos = lerDinheiro(watch('valor'))
  const data = watch('data')
  const partes =
    valorCentavos && divisao && divisao.length > 1 && dataValida(data)
      ? partesDaDespesa({ valorCentavos, divisao, data })
      : null

  async function aoEnviar(dados: DadosDespesa) {
    if (!divisao) {
      setSemResponsavel(true)
      return
    }
    setErro(null)
    try {
      await salvar.mutateAsync({ id, lancadoPorId: atual ? null : eu.pessoaId, dados, divisao })
      toast.success('Despesa da casa salva')
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  async function aoExcluir() {
    try {
      await excluir.mutateAsync(id)
      toast.success('Despesa excluída')
      aoFechar()
    } catch (falha) {
      toast.error(`Não foi excluída. ${mensagemDoErro(falha)}`)
    }
  }

  return (
    <Folha
      titulo={atual ? 'Editar despesa da casa' : 'Nova despesa da casa'}
      aoFechar={aoFechar}
      ocupada={ocupada}
      aoAbrir={() => setFocus('nome')}
    >
      <form onSubmit={handleSubmit(aoEnviar)} noValidate className="flex flex-col gap-4">
        <Campo rotulo="O que é" erro={errors.nome?.message}>
          {(controle) => (
            <Input
              {...controle}
              {...register('nome')}
              placeholder="Ex.: internet"
              autoComplete="off"
            />
          )}
        </Campo>
        <div className="grid grid-cols-2 gap-4">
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
          <Campo rotulo="Data" erro={errors.data?.message}>
            {(controle) => <Input {...controle} {...register('data')} type="date" />}
          </Campo>
        </div>
        {dataValida(data) && !aindaVaiAoPainel(mesDaData(data), hoje) && (
          <p role="status" className="text-sm">
            Despesa de mais de dois meses atrás fica só aqui na casa: não entra nem muda no painel
            de cada um.
          </p>
        )}
        <Campo rotulo="Categoria" erro={errors.categoria?.message}>
          {(controle) => (
            <NativeSelect {...controle} {...register('categoria')}>
              {CATEGORIAS_DA_CASA.map((c) => (
                <NativeSelectOption key={c.id} value={c.id}>
                  {c.nome}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
        <div className="flex flex-col gap-2">
          <p aria-hidden="true" className="text-sm font-semibold">
            Quem paga
          </p>
          <EscolhaDivisao
            legenda="Quem paga"
            divisao={divisao}
            pessoas={pessoas}
            aoMudar={(nova) => {
              setDivisao(nova)
              setSemResponsavel(false)
            }}
          />
          {semResponsavel && (
            <p role="alert" className="text-sm text-destructive">
              Escolha quem paga
            </p>
          )}
          {partes && (
            <p className="text-sm text-muted-foreground">
              {pessoas
                .filter((p) => partes[p.pessoaId] !== undefined)
                .map((p, i) => (
                  <span key={p.pessoaId}>
                    {i > 0 && ', '}
                    {p.nome}: <Dinheiro centavos={partes[p.pessoaId] ?? 0} />
                  </span>
                ))}
            </p>
          )}
        </div>
        <ErroAoSalvar erro={erro} />
        <Button type="submit" size="lg" className="text-base" disabled={ocupada}>
          {isSubmitting ? 'Salvando…' : 'Salvar despesa'}
        </Button>
        {atual && (
          <Button
            type="button"
            variant={confirmando ? 'destructive' : 'ghost'}
            disabled={ocupada}
            onClick={() => (confirmando ? aoExcluir() : setConfirmando(true))}
          >
            {confirmando ? 'Confirmar exclusão' : 'Excluir despesa'}
          </Button>
        )}
      </form>
    </Folha>
  )
}
