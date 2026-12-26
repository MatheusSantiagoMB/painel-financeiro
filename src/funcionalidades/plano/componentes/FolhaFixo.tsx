import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { Campo } from '@/componentes/Campo'
import { ErroAoSalvar } from '@/componentes/Estados'
import { Folha } from '@/componentes/Folha'
import { Button } from '@/componentes/ui/button'
import { Input } from '@/componentes/ui/input'
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select'
import { formatarMes, mesDaData, somarMesesAoMes } from '@/dominio/datas'
import { centavosParaCampo } from '@/dominio/dinheiro'
import type { CategoriaBasica } from '@/dominio/lancamentos'
import { mesesEntre } from '@/dominio/plano'
import { mensagemDoErro } from '@/lib/erros'
import { novoId } from '@/lib/firebase'
import { useExcluirFixo, usePausarFixo, useSalvarFixo } from '../api'
import { type DadosFixo, type Fixo, type FormularioFixo, formularioFixo } from '../esquema'

interface Props {
  uid: string
  hoje: string
  fixo?: Fixo | undefined
  tipoInicial?: Fixo['tipo']
  contas: { id: string; nome: string; arquivada: boolean }[]
  categorias: (CategoriaBasica & { arquivada: boolean })[]
  aoFechar: () => void
}

const DIAS = Array.from({ length: 31 }, (_, i) => String(i + 1))

export function FolhaFixo({
  uid,
  hoje,
  fixo,
  tipoInicial = 'saida',
  contas,
  categorias,
  aoFechar,
}: Props) {
  const [id] = useState(() => fixo?.id ?? novoId())
  const [erro, setErro] = useState<unknown>(null)
  const [confirmando, setConfirmando] = useState(false)
  const salvar = useSalvarFixo(uid)
  const pausar = usePausarFixo(uid)
  const excluir = useExcluirFixo(uid)
  const mes = mesDaData(hoje)
  const contasDisponiveis = contas.filter((c) => !c.arquivada || c.id === fixo?.contaId)
  const {
    register,
    control,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<FormularioFixo, unknown, DadosFixo>({
    resolver: zodResolver(formularioFixo),
    defaultValues: {
      tipo: fixo?.tipo ?? tipoInicial,
      descricao: fixo?.descricao ?? (tipoInicial === 'entrada' ? 'Salário' : ''),
      valor: fixo ? centavosParaCampo(fixo.valorCentavos) : '',
      dia: String(fixo?.dia ?? Number(hoje.slice(8))),
      contaId: fixo?.contaId ?? contasDisponiveis[0]?.id ?? '',
      categoriaId:
        fixo?.categoriaId ??
        (tipoInicial === 'entrada' && categorias.some((c) => c.id === 'salario') ? 'salario' : ''),
      comeca: 'este',
      vezes: fixo?.fim ? String(Math.max(0, mesesEntre(fixo.geradoAte, fixo.fim))) : '',
    },
  })
  const tipo = useWatch({ control, name: 'tipo' })
  const ocupada = isSubmitting || pausar.isPending || excluir.isPending

  async function aoEnviar(dados: DadosFixo) {
    if (!fixo && dados.vezes === 0) {
      setError('vezes', { message: 'Use de 1 a 120' })
      return
    }
    setErro(null)
    try {
      await salvar.mutateAsync({ id, dados, hoje, vistoAte: fixo?.geradoAte ?? null })
      toast.success(dados.campos.tipo === 'saida' ? 'Despesa fixa salva' : 'Entrada mensal salva')
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  async function fazer(acao: Promise<void>, pronto: string) {
    try {
      await acao
      toast.success(pronto)
      aoFechar()
    } catch (falha) {
      toast.error(mensagemDoErro(falha))
    }
  }

  return (
    <Folha
      titulo={
        tipo === 'entrada'
          ? fixo
            ? 'Editar entrada mensal'
            : 'Salário ou outra entrada mensal'
          : fixo
            ? 'Editar despesa fixa'
            : 'Nova despesa fixa'
      }
      aoFechar={aoFechar}
      ocupada={ocupada}
      aoAbrir={() => setFocus(tipoInicial === 'entrada' ? 'valor' : 'descricao')}
    >
      <form onSubmit={handleSubmit(aoEnviar)} noValidate className="flex flex-col gap-4">
        <Campo rotulo="Nome" erro={errors.descricao?.message}>
          {(controle) => (
            <Input
              {...controle}
              {...register('descricao')}
              placeholder={tipo === 'saida' ? 'Ex.: academia' : 'Ex.: salário'}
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
          <Campo
            rotulo={tipo === 'saida' ? 'Vence todo dia' : 'Cai todo dia'}
            erro={errors.dia?.message}
          >
            {(controle) => (
              <NativeSelect {...controle} {...register('dia')}>
                {DIAS.map((dia) => (
                  <NativeSelectOption key={dia} value={dia}>
                    {dia}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
        </div>
        <Campo rotulo="Categoria" erro={errors.categoriaId?.message}>
          {(controle) => (
            <NativeSelect {...controle} {...register('categoriaId')}>
              <NativeSelectOption value="">Escolha</NativeSelectOption>
              {categorias
                .filter((c) => c.tipo === tipo && (!c.arquivada || c.id === fixo?.categoriaId))
                .map((c) => (
                  <NativeSelectOption key={c.id} value={c.id}>
                    {c.nome}
                  </NativeSelectOption>
                ))}
            </NativeSelect>
          )}
        </Campo>
        <Campo
          rotulo={tipo === 'saida' ? 'Sai da conta' : 'Entra na conta'}
          erro={errors.contaId?.message}
        >
          {(controle) => (
            <NativeSelect {...controle} {...register('contaId')}>
              {contasDisponiveis.map((c) => (
                <NativeSelectOption key={c.id} value={c.id}>
                  {c.nome}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
        {!fixo && (
          <Campo
            rotulo="Começa em"
            ajuda="Se você já lançou o deste mês, escolha o próximo."
            erro={errors.comeca?.message}
          >
            {(controle) => (
              <NativeSelect {...controle} {...register('comeca')}>
                <NativeSelectOption value="este">{formatarMes(mes)}</NativeSelectOption>
                <NativeSelectOption value="proximo">
                  {formatarMes(somarMesesAoMes(mes, 1))}
                </NativeSelectOption>
              </NativeSelect>
            )}
          </Campo>
        )}
        <Campo
          rotulo="Quantas vezes ainda (opcional)"
          ajuda="Para parcelas. Em branco, repete todo mês sem fim."
          erro={errors.vezes?.message}
        >
          {(controle) => (
            <Input
              {...controle}
              {...register('vezes')}
              inputMode="numeric"
              placeholder="Sem fim"
              autoComplete="off"
            />
          )}
        </Campo>
        {fixo && (
          <p className="text-sm text-muted-foreground">
            A mudança vale para os próximos meses. O que já foi lançado não muda.
          </p>
        )}
        <ErroAoSalvar erro={erro} />
        <Button type="submit" size="lg" className="text-base" disabled={ocupada}>
          {isSubmitting ? 'Salvando…' : 'Salvar'}
        </Button>
        {fixo && (
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={ocupada}
              onClick={() =>
                fazer(
                  pausar.mutateAsync({ id, ativa: !fixo.ativa, hoje }),
                  fixo.ativa ? 'Desativada' : 'Ativada',
                )
              }
            >
              {fixo.ativa ? 'Desativar' : 'Ativar'}
            </Button>
            <Button
              type="button"
              variant={confirmando ? 'destructive' : 'outline'}
              disabled={ocupada}
              onClick={() =>
                confirmando ? fazer(excluir.mutateAsync(id), 'Excluída') : setConfirmando(true)
              }
            >
              {confirmando ? 'Confirmar exclusão' : 'Excluir'}
            </Button>
          </div>
        )}
      </form>
    </Folha>
  )
}
