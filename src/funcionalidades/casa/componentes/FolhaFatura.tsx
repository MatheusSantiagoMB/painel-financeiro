import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { ErroAoSalvar } from '@/componentes/Estados'
import { Folha } from '@/componentes/Folha'
import { Button } from '@/componentes/ui/button'
import { formatarMes, mesDaData } from '@/dominio/datas'
import { centavosParaCampo } from '@/dominio/dinheiro'
import { useEditarFatura, useExcluirFatura } from '../api'
import { type DadosFatura, type Fatura, formularioFatura, type Pessoa } from '../esquema'
import { CamposDaFatura, type CamposFatura } from './FormularioFatura'

interface Props {
  fatura: Fatura
  pessoas: Pessoa[]
  aoFechar: () => void
  aoExcluir: () => void
}

export function FolhaFatura({ fatura, pessoas, aoFechar, aoExcluir }: Props) {
  const editar = useEditarFatura(fatura.id)
  const excluir = useExcluirFatura(fatura.id)
  const [confirmando, setConfirmando] = useState(false)
  const [erro, setErro] = useState<unknown>(null)
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CamposFatura, unknown, DadosFatura>({
    resolver: zodResolver(formularioFatura),
    defaultValues: {
      cartao: fatura.cartao,
      vencimento: fatura.vencimento,
      total:
        fatura.totalInformadoCentavos === null
          ? ''
          : centavosParaCampo(fatura.totalInformadoCentavos),
      quemPagaId: fatura.quemPagaId,
    },
  })
  // Quem pagou, pagou ao anterior: a marcação não vale para outra pessoa.
  const perdePagamentos =
    watch('quemPagaId') !== fatura.quemPagaId && Object.keys(fatura.recebidos).length > 0
  const ocupada = isSubmitting || excluir.isPending

  async function aoEnviar({ vencimento, total, quemPagaId }: DadosFatura) {
    if (mesDaData(vencimento) !== fatura.mes) {
      setError('vencimento', { message: `Use um dia de ${formatarMes(fatura.mes)}` })
      return
    }
    setErro(null)
    try {
      await editar.mutateAsync({
        vencimento,
        totalInformadoCentavos: total,
        quemPagaId,
        ...(quemPagaId === fatura.quemPagaId ? {} : { recebidos: {} }),
      })
      toast.success('Fatura salva')
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  async function confirmarExclusao() {
    setErro(null)
    try {
      await excluir.mutateAsync()
      toast.success('Fatura excluída')
      aoExcluir()
    } catch (falha) {
      setErro(falha)
    }
  }

  return (
    <Folha titulo="Editar fatura" aoFechar={aoFechar} ocupada={ocupada}>
      <form onSubmit={handleSubmit(aoEnviar)} noValidate className="flex flex-col gap-5">
        <CamposDaFatura
          register={register}
          errors={errors}
          pessoas={pessoas}
          cartaoFixo={fatura.cartao}
        />
        {perdePagamentos && (
          <p className="text-destructive">
            Ao trocar quem paga, as marcações de "já pagou" desta fatura são apagadas.
          </p>
        )}
        <ErroAoSalvar erro={erro} />
        <Button type="submit" size="lg" className="text-base" disabled={ocupada}>
          {isSubmitting ? 'Salvando…' : 'Salvar fatura'}
        </Button>
        {fatura.partes ? (
          <p className="text-sm text-muted-foreground">
            Esta fatura já foi concluída uma vez, e a parte de cada um pode estar no painel. Por
            isso ela não pode ser excluída, só corrigida.
          </p>
        ) : confirmando ? (
          <div className="flex flex-col gap-3 border-t pt-4">
            <p>Excluir a fatura e todas as compras dela? Não dá para desfazer.</p>
            <Button
              type="button"
              variant="destructive"
              disabled={ocupada}
              onClick={confirmarExclusao}
            >
              {excluir.isPending ? 'Excluindo…' : 'Excluir fatura e compras'}
            </Button>
          </div>
        ) : (
          <Button type="button" variant="ghost" onClick={() => setConfirmando(true)}>
            Excluir fatura
          </Button>
        )}
      </form>
    </Folha>
  )
}
