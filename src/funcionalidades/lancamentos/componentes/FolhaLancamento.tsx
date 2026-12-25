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
import { centavosParaCampo } from '@/dominio/dinheiro'
import type { DadosLancamento, TipoLancamento } from '@/dominio/lancamentos'
import { mensagemDoErro } from '@/lib/erros'
import { novoId } from '@/lib/firebase'
import { criarPreferencia } from '@/lib/preferencia'
import { useExcluirLancamentos, useRestaurarLancamentos, useSalvarLancamento } from '../api'
import { type CamposFormulario, criarFormulario, type Lancamento } from '../esquema'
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

interface Props {
  uid: string
  hoje: string
  contas: ContaOpcao[]
  categorias: CategoriaOpcao[]
  /** Vazio para lançar; um documento, ou as duas pontas da transferência, para editar. */
  grupo?: Lancamento[]
  aoFechar: () => void
}

function valoresIniciais(
  grupo: Lancamento[],
  contas: ContaOpcao[],
  categorias: CategoriaOpcao[],
  hoje: string,
): CamposFormulario {
  const ativas = disponiveis(contas, null)
  const [primeiro] = grupo
  if (!primeiro) {
    const lembrada = ativas.find((c) => c.id === ultimaConta.ler()) ?? ativas[0]
    return {
      tipo: 'saida',
      valor: '',
      descricao: '',
      data: hoje,
      contaId: lembrada?.id ?? '',
      contaDestinoId: '',
      categoriaId: '',
      oculto: false,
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
  }
}

export function FolhaLancamento({ uid, hoje, contas, categorias, grupo = [], aoFechar }: Props) {
  const editando = grupo.length > 0
  const [id] = useState(() => grupo[0]?.transferenciaId ?? grupo[0]?.id ?? novoId())
  const [erro, setErro] = useState<unknown>(null)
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
  } = useForm<CamposFormulario, unknown, DadosLancamento>({
    resolver: zodResolver(
      criarFormulario(hoje, (idCategoria) => categorias.find((c) => c.id === idCategoria)?.nome),
    ),
    defaultValues: valoresIniciais(grupo, contas, categorias, hoje),
  })
  // A parte da casa segue a fatura: valor e data só mudam lá.
  const daCasa = grupo[0]?.origem === 'casa'
  const tipo = watch('tipo')
  const ocupado = isSubmitting || excluir.isPending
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

  async function aoEnviar(dados: DadosLancamento) {
    setErro(null)
    try {
      await salvar.mutateAsync({ id, novo: !editando, dados })
      ultimaConta.mudar(dados.contaId)
      toast.success(NOMES[dados.tipo].salvo)
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  async function desfazer() {
    try {
      await restaurar.mutateAsync(grupo)
      toast.success('Lançamento de volta')
    } catch (falha) {
      toast.error(`Não voltou. ${mensagemDoErro(falha)}`, {
        action: { label: 'Tentar de novo', onClick: desfazer },
        duration: Number.POSITIVE_INFINITY,
      })
    }
  }

  async function aoExcluir() {
    setErro(null)
    try {
      await excluir.mutateAsync(grupo)
      toast('Lançamento excluído', {
        action: { label: 'Desfazer', onClick: desfazer },
        duration: 10_000,
      })
      aoFechar()
    } catch (falha) {
      setErro(falha)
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
        {!(editando && ehTransferencia) && !daCasa && (
          <Escolha
            legenda="Tipo do lançamento"
            // Categoria de gasto em uma entrada é estorno: não pode sobrar da escolha anterior.
            registro={register('tipo', { onChange: () => setValue('categoriaId', '') })}
            opcoes={[
              { valor: 'saida', nome: 'Gasto', desabilitada: tipoTravado && ehTransferencia },
              { valor: 'entrada', nome: 'Entrada', desabilitada: tipoTravado && ehTransferencia },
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

        <Campo rotulo="Valor (R$)" erro={errors.valor?.message}>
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

        <div className="grid grid-cols-2 gap-4">
          <Campo rotulo={ehTransferencia ? 'Sai de' : 'Conta'} erro={errors.contaId?.message}>
            {(controle) => (
              <NativeSelect {...controle} {...register('contaId')}>
                {contasDisponiveis(origemAtual?.contaId).map((c) => (
                  <NativeSelectOption key={c.id} value={c.id}>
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
