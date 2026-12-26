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
import { mensagemDoErro } from '@/lib/erros'
import { novoId } from '@/lib/firebase'
import { useExcluirDevedor, useSalvarDevedor } from '../api'
import { type DadosDevedor, type Devedor, formularioDevedor } from '../esquema'

interface Props {
  uid: string
  atual?: Devedor | undefined
  aoFechar: () => void
}

export function FolhaDevedor({ uid, atual, aoFechar }: Props) {
  const [id] = useState(() => atual?.id ?? novoId())
  const [erro, setErro] = useState<unknown>(null)
  const [confirmando, setConfirmando] = useState(false)
  const salvar = useSalvarDevedor(uid)
  const excluir = useExcluirDevedor(uid)
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof formularioDevedor>, unknown, DadosDevedor>({
    resolver: zodResolver(formularioDevedor),
    defaultValues: { nome: atual?.nome ?? '' },
  })
  const ocupada = isSubmitting || excluir.isPending

  async function aoEnviar(dados: DadosDevedor) {
    setErro(null)
    try {
      await salvar.mutateAsync({ id, novo: !atual, dados })
      toast.success('Pessoa salva')
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  async function aoExcluir() {
    try {
      await excluir.mutateAsync(id)
      toast.success('Pessoa excluída')
      aoFechar()
    } catch (falha) {
      toast.error(`Não foi excluída. ${mensagemDoErro(falha)}`)
    }
  }

  return (
    <Folha
      titulo={atual ? 'Editar pessoa' : 'Quem te deve?'}
      aoFechar={aoFechar}
      ocupada={ocupada}
      aoAbrir={() => setFocus('nome')}
    >
      <form onSubmit={handleSubmit(aoEnviar)} noValidate className="flex flex-col gap-4">
        <Campo rotulo="Nome" ajuda="Só você vê." erro={errors.nome?.message}>
          {(controle) => <Input {...controle} {...register('nome')} autoComplete="off" />}
        </Campo>
        <ErroAoSalvar erro={erro} />
        <Button type="submit" size="lg" className="text-base" disabled={ocupada}>
          {isSubmitting ? 'Salvando…' : 'Salvar pessoa'}
        </Button>
        {atual && (
          <Button
            type="button"
            variant={confirmando ? 'destructive' : 'ghost'}
            disabled={ocupada}
            onClick={() => (confirmando ? aoExcluir() : setConfirmando(true))}
          >
            {confirmando ? 'Confirmar: excluir com todo o histórico' : 'Excluir pessoa'}
          </Button>
        )}
      </form>
    </Folha>
  )
}
