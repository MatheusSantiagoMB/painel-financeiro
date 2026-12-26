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
import { type ContaComDias, diasDoCartao } from '@/dominio/cartao'
import { formatarMes, mesDaData, somarMesesAoMes } from '@/dominio/datas'
import { comoLancamentos, parcelasAnotadas } from '@/dominio/devedores'
import { centavosParaCampo } from '@/dominio/dinheiro'
import { mensagemDoErro } from '@/lib/erros'
import { novoId } from '@/lib/firebase'
import { useAssumirCompra, useExcluirAnotacao, useSalvarDivida } from '../api'
import { type DadosDivida, type Devedor, type Divida, formularioDivida } from '../esquema'

/** O que esta funcionalidade precisa saber de contas e categorias. Quem busca é a rota. */
export interface Cadastros {
  contas: (ContaComDias & { nome: string; arquivada: boolean })[]
  categorias: { id: string; nome: string; tipo: string; arquivada: boolean }[]
}

const MINHA = 'minha'

interface Props extends Cadastros {
  uid: string
  hoje: string
  devedor: Pick<Devedor, 'id' | 'nome'>
  /** Para quem a compra pode passar. */
  pessoas: Pick<Devedor, 'id' | 'nome'>[]
  atual?: Divida | undefined
  aoFechar: () => void
}

export function FolhaDivida(props: Props) {
  const { uid, hoje, devedor, pessoas, contas, categorias, atual, aoFechar } = props
  const mesAtual = mesDaData(hoje)
  const cartoes = contas.filter((c) => diasDoCartao(c) && (!c.arquivada || c.id === atual?.contaId))
  const [deQuem, setDeQuem] = useState(devedor.id)
  const [categoriaId, setCategoriaId] = useState('')
  const [semCategoria, setSemCategoria] = useState(false)
  const assumir = useAssumirCompra(uid)
  const [id] = useState(() => atual?.id ?? novoId())
  const [erro, setErro] = useState<unknown>(null)
  const salvar = useSalvarDivida(uid)
  const excluir = useExcluirAnotacao(uid)
  const meses = [-1, 0, 1, 2].map((n) => somarMesesAoMes(mesAtual, n))
  if (atual && !meses.includes(atual.primeiroMes)) meses.unshift(atual.primeiroMes)
  const {
    register,
    handleSubmit,
    watch,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof formularioDivida>, unknown, DadosDivida>({
    resolver: zodResolver(formularioDivida),
    defaultValues: {
      descricao: atual?.descricao ?? '',
      valor: atual ? centavosParaCampo(atual.valorCentavos) : '',
      // O que se compra hoje costuma vir na fatura do mês que vem.
      primeiroMes: atual?.primeiroMes ?? somarMesesAoMes(mesAtual, 1),
      parcela: String(atual?.parcelaNumero ?? 1),
      total: String(atual?.parcelaTotal ?? atual?.vezes ?? 1),
      contaId: atual ? (atual.contaId ?? '') : (cartoes[0]?.id ?? ''),
    },
  })
  const ocupada = isSubmitting || excluir.isPending

  const ficouMinha = deQuem === MINHA

  async function aoEnviar(formulario: DadosDivida) {
    const { parcelaNumero, parcelaTotal } = formulario
    const vezes = parcelasAnotadas(parcelaNumero ?? 1, parcelaTotal ?? 1, atual)
    const dados = { ...formulario, vezes }
    const cartao = diasDoCartao(contas.find((c) => c.id === dados.contaId))
    if (ficouMinha && !categoriaId) {
      setSemCategoria(true)
      return
    }
    setErro(null)
    try {
      if (ficouMinha && cartao && dados.contaId) {
        const destino = { contaId: dados.contaId, categoriaId, cartao, hoje }
        await assumir.mutateAsync({
          divida: id,
          lancamentos: comoLancamentos({ ...dados, id }, destino),
        })
        toast.success('Agora a compra é sua')
      } else {
        await salvar.mutateAsync({ id, devedorId: deQuem, novo: !atual, dados })
        toast.success('Compra anotada')
      }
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
        {atual && (
          <Campo rotulo="De quem é esta compra">
            {(controle) => (
              <NativeSelect
                {...controle}
                value={deQuem}
                // A tentativa que falhou pode ter gravado do outro lado.
                disabled={erro !== null}
                onChange={(evento) => setDeQuem(evento.target.value)}
              >
                {pessoas.map((p) => (
                  <NativeSelectOption key={p.id} value={p.id}>
                    De {p.nome}
                  </NativeSelectOption>
                ))}
                {watch('contaId') && <NativeSelectOption value={MINHA}>Minha</NativeSelectOption>}
              </NativeSelect>
            )}
          </Campo>
        )}
        {ficouMinha && (
          <Campo rotulo="Categoria" erro={semCategoria ? 'Escolha a categoria' : undefined}>
            {(controle) => (
              <NativeSelect
                {...controle}
                value={categoriaId}
                onChange={(evento) => {
                  setCategoriaId(evento.target.value)
                  setSemCategoria(false)
                }}
              >
                <NativeSelectOption value="">Escolha</NativeSelectOption>
                {categorias
                  .filter((c) => c.tipo === 'saida' && !c.arquivada)
                  .map((c) => (
                    <NativeSelectOption key={c.id} value={c.id}>
                      {c.nome}
                    </NativeSelectOption>
                  ))}
              </NativeSelect>
            )}
          </Campo>
        )}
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
        <div className="grid grid-cols-2 gap-4">
          <Campo rotulo="Está na parcela" erro={errors.parcela?.message}>
            {(controle) => (
              <Input
                {...controle}
                {...register('parcela')}
                inputMode="numeric"
                autoComplete="off"
              />
            )}
          </Campo>
          <Campo rotulo="Quantas parcelas" erro={errors.total?.message}>
            {(controle) => (
              <Input {...controle} {...register('total')} inputMode="numeric" autoComplete="off" />
            )}
          </Campo>
        </div>
        {cartoes.length > 0 && (
          <Campo rotulo="Em qual cartão" erro={errors.contaId?.message}>
            {(controle) => (
              <NativeSelect {...controle} {...register('contaId')}>
                {cartoes.map((c) => (
                  <NativeSelectOption key={c.id} value={c.id}>
                    {c.nome}
                  </NativeSelectOption>
                ))}
                {!ficouMinha && <NativeSelectOption value="">Não foi no cartão</NativeSelectOption>}
              </NativeSelect>
            )}
          </Campo>
        )}
        <Campo
          rotulo="Primeira fatura"
          ajuda="A fatura em que vem a parcela acima."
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
