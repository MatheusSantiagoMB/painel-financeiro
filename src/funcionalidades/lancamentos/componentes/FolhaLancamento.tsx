import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Campo } from '@/componentes/Campo'
import { Escolha } from '@/componentes/Escolha'
import { ErroAoSalvar } from '@/componentes/Estados'
import { Folha } from '@/componentes/Folha'
import { Button } from '@/componentes/ui/button'
import { Input } from '@/componentes/ui/input'
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from '@/componentes/ui/native-select'
import {
  type DiasDoCartao,
  diasDoCartao,
  dividirEmParcelas,
  type Escopo,
  faturaDaCompra,
  LIMITE_DE_PARCELAS,
  prepararLancamento,
} from '@/dominio/cartao'
import { dataValida, formatarData, formatarMes, nomeDoMes } from '@/dominio/datas'
import { centavosParaCampo, formatarDinheiro, lerDinheiro } from '@/dominio/dinheiro'
import type { TipoLancamento } from '@/dominio/lancamentos'
import { mensagemDoErro } from '@/lib/erros'
import { novoId } from '@/lib/firebase'
import { criarPreferencia } from '@/lib/preferencia'
import {
  buscarParcelas,
  useExcluirLancamentos,
  useRestaurarLancamentos,
  useSalvarLancamento,
} from '../api'
import {
  type CamposFormulario,
  criarFormulario,
  type Formulario,
  type Lancamento,
} from '../esquema'
import { type CategoriaOpcao, type ContaOpcao, disponiveis } from '../opcoes'

const ultimaConta = criarPreferencia('ultimaConta', z.string().catch(''))

const NOMES: Record<TipoLancamento, { objeto: string; salvo: string }> = {
  saida: { objeto: 'gasto', salvo: 'Gasto salvo' },
  entrada: { objeto: 'entrada', salvo: 'Entrada salva' },
  transferencia: {
    objeto: 'transferência',
    salvo: 'Transferência salva',
  },
}

interface Pagamento {
  contaId: string
  faturaMes: string
  valorCentavos: number
}

interface Props {
  uid: string
  hoje: string
  contas: ContaOpcao[]
  categorias: CategoriaOpcao[]
  /** Vazio para lançar; um documento, ou as duas pontas da transferência, para editar. */
  grupo?: Lancamento[]
  /** Abre como o pagamento desta fatura. */
  pagamento?: Pagamento
  aoFechar: () => void
}

function valoresIniciais(
  grupo: Lancamento[],
  contas: ContaOpcao[],
  categorias: CategoriaOpcao[],
  hoje: string,
  pagamento: Pagamento | undefined,
): CamposFormulario {
  const ativas = disponiveis(contas, null)
  const [primeiro] = grupo
  if (!primeiro) {
    const lembrada = ativas.find((c) => c.id === ultimaConta.ler()) ?? ativas[0]
    const novo = {
      valor: '',
      descricao: '',
      data: hoje,
      contaId: lembrada?.id ?? '',
      contaDestinoId: '',
      categoriaId: '',
      oculto: false,
      vezes: '1',
    }
    if (!pagamento) return { ...novo, tipo: 'saida' }
    const comDinheiro = ativas.filter((c) => c.tipo !== 'cartao')
    return {
      ...novo,
      tipo: 'transferencia',
      valor: pagamento.valorCentavos > 0 ? centavosParaCampo(pagamento.valorCentavos) : '',
      descricao: `Fatura de ${nomeDoMes(pagamento.faturaMes)}`,
      contaId: (comDinheiro.find((c) => c.id === lembrada?.id) ?? comDinheiro[0])?.id ?? '',
      contaDestinoId: pagamento.contaId,
    }
  }
  const automatica =
    primeiro.tipo === 'transferencia'
      ? 'Transferência'
      : categorias.find((c) => c.id === primeiro.categoriaId)?.nome
  const origem = grupo.find((l) => l.valorCentavos < 0) ?? primeiro
  const destino = grupo.find((l) => l.transferenciaId && l.valorCentavos > 0)
  return {
    tipo: primeiro.tipo,
    valor: centavosParaCampo(primeiro.valorCentavos),
    // Descrição automática abre em branco, para acompanhar a troca de categoria.
    descricao: primeiro.descricao === automatica ? '' : primeiro.descricao,
    data: primeiro.data,
    contaId: origem.contaId,
    contaDestinoId: destino?.contaId ?? '',
    categoriaId: primeiro.categoriaId ?? '',
    oculto: primeiro.ocultoNasAnalises,
    vezes: '1',
  }
}

export function FolhaLancamento({
  uid,
  hoje,
  contas,
  categorias,
  grupo = [],
  pagamento,
  aoFechar,
}: Props) {
  const editando = grupo.length > 0
  const [id] = useState(() => grupo[0]?.transferenciaId ?? grupo[0]?.id ?? novoId())
  const [erro, setErro] = useState<unknown>(null)
  const parcela = grupo[0]?.parcelamentoId ? grupo[0] : undefined
  const [escopo, setEscopo] = useState<Escopo>('esta')
  const [buscando, setBuscando] = useState(false)
  const salvar = useSalvarLancamento(uid)
  const excluir = useExcluirLancamentos(uid)
  const restaurar = useRestaurarLancamentos(uid)
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<CamposFormulario, unknown, Formulario>({
    resolver: zodResolver(
      criarFormulario(hoje, (idCategoria) => categorias.find((c) => c.id === idCategoria)?.nome, {
        ehParcela: parcela !== undefined,
      }),
    ),
    defaultValues: valoresIniciais(grupo, contas, categorias, hoje, pagamento),
  })
  // A parte da casa segue a fatura: valor e data só mudam lá.
  const daCasa = grupo[0]?.origem === 'casa'
  const tipo = watch('tipo')
  const ocupado = isSubmitting || excluir.isPending || buscando
  const ehTransferencia = tipo === 'transferencia'
  // Transferência usa outros ids. Se a tentativa que falhou chegou ao servidor, trocar entre ela
  // e os outros tipos deixaria o lançamento antigo para trás.
  const tipoTravado = !editando && erro !== null
  const contasDisponiveis = (emUso: string | undefined) => disponiveis(contas, emUso)
  const origemAtual = grupo.find((l) => l.valorCentavos < 0) ?? grupo[0]
  const destinoAtual = grupo.find((l) => l.transferenciaId && l.valorCentavos > 0)
  const categoriasDisponiveis = disponiveis(categorias, grupo[0]?.categoriaId)
  const doTipo = categoriasDisponiveis.filter((c) => c.tipo === tipo)
  const deEstorno =
    tipo === 'entrada' ? categoriasDisponiveis.filter((c) => c.tipo === 'saida') : []

  const cartao =
    tipo === 'saida' ? diasDoCartao(contas.find((c) => c.id === watch('contaId'))) : undefined
  const data = watch('data')
  const vezes = Number(watch('vezes'))
  const total = lerDinheiro(watch('valor'))
  // Com parcelas é igual: só a mesma conta e o mesmo tipo repetem os mesmos ids.
  const comParcelas = tipoTravado && cartao !== undefined && vezes > 1

  async function aoEnviar({ dados, vezes }: Formulario) {
    setErro(null)
    try {
      const documentos =
        parcela && dados.tipo !== 'transferencia'
          ? (await buscarParcelas(uid, parcela, escopo)).map((p) => ({
              id: p.id,
              // Só o que a pessoa mudou: as outras parcelas podem ter valor e nome próprios.
              campos: {
                ...(dados.descricao !== parcela.descricao && { descricao: dados.descricao }),
                ...(dados.categoriaId !== parcela.categoriaId && {
                  categoriaId: dados.categoriaId,
                }),
                ...(dados.valorCentavos !== Math.abs(parcela.valorCentavos) && {
                  valorCentavos: Math.sign(p.valorCentavos) * dados.valorCentavos,
                }),
                ...(dados.ocultoNasAnalises !== parcela.ocultoNasAnalises && {
                  ocultoNasAnalises: dados.ocultoNasAnalises,
                }),
              },
            }))
          : prepararLancamento(id, dados, contas, {
              vezes: cartao && !editando ? vezes : 1,
              antes: grupo,
              pagamento,
            })
      await salvar.mutateAsync({ novo: !editando, documentos })
      ultimaConta.mudar(dados.contaId)
      toast.success(NOMES[dados.tipo].salvo)
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  async function desfazer(apagados: Lancamento[]) {
    try {
      await restaurar.mutateAsync(apagados)
      toast.success('Lançamento de volta')
    } catch (falha) {
      toast.error(`Não voltou. ${mensagemDoErro(falha)}`, {
        action: { label: 'Tentar de novo', onClick: () => desfazer(apagados) },
        duration: Number.POSITIVE_INFINITY,
      })
    }
  }

  async function aoExcluir() {
    setErro(null)
    setBuscando(true)
    try {
      const alvos = parcela ? await buscarParcelas(uid, parcela, escopo) : grupo
      await excluir.mutateAsync(alvos)
      toast(
        alvos.length > 1 && parcela ? `${alvos.length} parcelas excluídas` : 'Lançamento excluído',
        {
          action: { label: 'Desfazer', onClick: () => desfazer(alvos) },
          duration: 10_000,
        },
      )
      aoFechar()
    } catch (falha) {
      setErro(falha)
      setBuscando(false)
    }
  }

  return (
    <Folha
      titulo={editando ? `Editar ${NOMES[tipo].objeto}` : 'Novo lançamento'}
      aoFechar={aoFechar}
      ocupada={ocupado}
      aoAbrir={() => setFocus('valor')}
    >
      <form onSubmit={handleSubmit(aoEnviar)} noValidate className="flex flex-col gap-4">
        {!(editando && ehTransferencia) && !daCasa && !parcela && !pagamento && (
          <Escolha
            legenda="Tipo do lançamento"
            // Categoria de gasto em uma entrada é estorno: não pode sobrar da escolha anterior.
            registro={register('tipo', { onChange: () => setValue('categoriaId', '') })}
            opcoes={[
              { valor: 'saida', nome: 'Gasto', desabilitada: tipoTravado && ehTransferencia },
              {
                valor: 'entrada',
                nome: 'Entrada',
                desabilitada: comParcelas || (tipoTravado && ehTransferencia),
              },
              ...(editando
                ? []
                : [
                    {
                      valor: 'transferencia' as const,
                      nome: 'Transferência',
                      desabilitada:
                        (tipoTravado && !ehTransferencia) ||
                        contasDisponiveis(undefined).length < 2,
                    },
                  ]),
            ]}
          />
        )}

        <Campo
          rotulo={parcela ? 'Valor da parcela (R$)' : 'Valor (R$)'}
          erro={errors.valor?.message}
        >
          {(controle) => (
            <Input
              {...controle}
              {...register('valor')}
              readOnly={daCasa}
              inputMode="decimal"
              placeholder="0,00"
              autoComplete="off"
              className="h-14 text-2xl font-semibold tabular-nums"
            />
          )}
        </Campo>

        {!ehTransferencia && (
          <Campo rotulo="Categoria" erro={errors.categoriaId?.message}>
            {(controle) => (
              <NativeSelect {...controle} {...register('categoriaId')}>
                <NativeSelectOption value="">Escolha</NativeSelectOption>
                {doTipo.map((c) => (
                  <NativeSelectOption key={c.id} value={c.id}>
                    {c.nome}
                  </NativeSelectOption>
                ))}
                {deEstorno.length > 0 && (
                  <NativeSelectOptGroup label="Estorno de um gasto">
                    {deEstorno.map((c) => (
                      <NativeSelectOption key={c.id} value={c.id}>
                        {c.nome}
                      </NativeSelectOption>
                    ))}
                  </NativeSelectOptGroup>
                )}
              </NativeSelect>
            )}
          </Campo>
        )}

        {parcela ? (
          <>
            <p className="text-muted-foreground">
              Parcela {parcela.parcelaNumero} de {parcela.parcelaTotal}, em{' '}
              {formatarData(parcela.data)}
              {parcela.faturaMes && `, na fatura de ${formatarMes(parcela.faturaMes)}`}.
            </p>
            <Escolha
              legenda="Quais parcelas mudar"
              registro={{
                name: 'escopo',
                onChange: async (evento) => setEscopo(evento.target.value),
              }}
              marcada={escopo}
              opcoes={[
                { valor: 'esta', nome: 'Só esta' },
                { valor: 'proximas', nome: 'Esta e as próximas' },
                { valor: 'todas', nome: 'Todas' },
              ]}
            />
          </>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            <Campo rotulo={ehTransferencia ? 'Sai de' : 'Conta'} erro={errors.contaId?.message}>
              {(controle) => (
                <NativeSelect {...controle} {...register('contaId')}>
                  {contasDisponiveis(origemAtual?.contaId).map((c) => (
                    <NativeSelectOption
                      key={c.id}
                      value={c.id}
                      disabled={comParcelas && c.id !== watch('contaId')}
                    >
                      {c.nome}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </Campo>
            {ehTransferencia && (
              <Campo rotulo="Vai para" erro={errors.contaDestinoId?.message}>
                {(controle) => (
                  <NativeSelect {...controle} {...register('contaDestinoId')}>
                    <NativeSelectOption value="">Escolha</NativeSelectOption>
                    {contasDisponiveis(destinoAtual?.contaId).map((c) => (
                      <NativeSelectOption key={c.id} value={c.id}>
                        {c.nome}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                )}
              </Campo>
            )}
            <Campo rotulo="Data" erro={errors.data?.message}>
              {(controle) => (
                <Input {...controle} {...register('data')} type="date" readOnly={daCasa} />
              )}
            </Campo>
          </div>
        )}

        {cartao && !editando && (
          <Campo
            rotulo="Em quantas vezes"
            erro={errors.vezes?.message}
            ajuda={ajudaDoCartao(cartao, data, vezes, total)}
          >
            {(controle) => (
              <Input
                {...controle}
                {...register('vezes')}
                // Cada parcela tem id próprio: mudar depois de uma falha deixaria sobras.
                readOnly={erro !== null}
                inputMode="numeric"
                autoComplete="off"
              />
            )}
          </Campo>
        )}

        <Campo rotulo="Descrição (opcional)" erro={errors.descricao?.message}>
          {(controle) => (
            <Input
              {...controle}
              {...register('descricao')}
              placeholder={ehTransferencia ? 'Transferência' : 'Em branco, usa a categoria'}
              autoComplete="off"
            />
          )}
        </Campo>

        {!ehTransferencia && (
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" {...register('oculto')} className="size-5 accent-ring" />
            Deixar fora dos totais e gráficos
          </label>
        )}

        {daCasa && (
          <p className="text-sm text-muted-foreground">
            É a sua parte de uma fatura da casa. O valor e a data mudam sozinhos se a fatura for
            corrigida.
          </p>
        )}
        <ErroAoSalvar erro={erro} />
        <div className="flex gap-3">
          {editando && !daCasa && (
            <Button
              type="button"
              variant="destructive"
              size="lg"
              className="text-base"
              disabled={ocupado}
              onClick={aoExcluir}
            >
              Excluir
            </Button>
          )}
          <Button type="submit" size="lg" className="flex-1 text-base" disabled={ocupado}>
            {isSubmitting ? 'Salvando…' : `Salvar ${NOMES[tipo].objeto}`}
          </Button>
        </div>
      </form>
    </Folha>
  )
}

function ajudaDoCartao(cartao: DiasDoCartao, data: string, vezes: number, total: number | null) {
  const fatura = dataValida(data)
    ? `Cai na fatura de ${formatarMes(faturaDaCompra(data, cartao))}`
    : ''
  const parcelado = total && vezes > 1 && vezes <= LIMITE_DE_PARCELAS
  if (!parcelado) return fatura && `${fatura}.`
  const [primeira = 0] = dividirEmParcelas(total, vezes)
  return `${vezes}x de ${formatarDinheiro(primeira)}. ${fatura && `A primeira ${fatura.toLowerCase()}.`}`
}
