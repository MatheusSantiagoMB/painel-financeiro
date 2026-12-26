import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { Campo } from '@/componentes/Campo'
import { Escolha } from '@/componentes/Escolha'
import { ErroAoSalvar } from '@/componentes/Estados'
import { Folha } from '@/componentes/Folha'
import { Button } from '@/componentes/ui/button'
import { Input } from '@/componentes/ui/input'
import { centavosParaCampo } from '@/dominio/dinheiro'
import { novoId } from '@/lib/firebase'
import { useExcluirGuardado, useSalvarGuardado } from '../api'
import { type DadosGuardado, formularioGuardado, type Guardado } from '../esquema'

interface Props {
  uid: string
  atual?: Guardado | undefined
  aoFechar: () => void
}

export function FolhaGuardado({ uid, atual, aoFechar }: Props) {
  const [id] = useState(() => atual?.id ?? novoId())
  const [erro, setErro] = useState<unknown>(null)
  const salvar = useSalvarGuardado(uid)
  const excluir = useExcluirGuardado(uid)
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof formularioGuardado>, unknown, DadosGuardado>({
    resolver: zodResolver(formularioGuardado),
    defaultValues: {
      nome: atual?.nome ?? '',
      valor: atual ? centavosParaCampo(atual.valorCentavos) : '',
      deQuem: atual?.meu === false ? 'outro' : 'meu',
    },
  })
  const ocupada = isSubmitting || excluir.isPending

  async function tentar(gravacao: () => Promise<unknown>, aviso: string) {
    setErro(null)
    try {
      await gravacao()
      toast.success(aviso)
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  return (
    <Folha
      titulo={atual ? 'Atualizar valor' : 'Dinheiro guardado'}
      aoFechar={aoFechar}
      ocupada={ocupada}
      aoAbrir={() => setFocus(atual ? 'valor' : 'nome')}
    >
      <form
        onSubmit={handleSubmit((dados) =>
          tentar(() => salvar.mutateAsync({ id, novo: !atual, dados }), 'Valor salvo'),
        )}
        noValidate
        className="flex flex-col gap-4"
      >
        <Campo rotulo="Onde está" erro={errors.nome?.message}>
          {(controle) => (
            <Input
              {...controle}
              {...register('nome')}
              placeholder="Ex.: caixinha, CDB"
              autoComplete="off"
            />
          )}
        </Campo>
        <Campo rotulo="Quanto há hoje (R$)" erro={errors.valor?.message}>
          {(controle) => (
            <Input
              {...controle}
              {...register('valor')}
              inputMode="decimal"
              placeholder="0,00"
              autoComplete="off"
              className="h-14 text-2xl font-semibold tabular-nums"
            />
          )}
        </Campo>
        <Escolha
          legenda="De quem é"
          registro={register('deQuem')}
          opcoes={[
            { valor: 'meu', nome: 'É meu' },
            { valor: 'outro', nome: 'É de outra pessoa' },
          ]}
        />
        <ErroAoSalvar erro={erro} />
        <Button type="submit" size="lg" className="text-base" disabled={ocupada}>
          {isSubmitting ? 'Salvando…' : 'Salvar valor'}
        </Button>
        {atual && (
          <Button
            type="button"
            variant="ghost"
            disabled={ocupada}
            onClick={() => tentar(() => excluir.mutateAsync(id), 'Valor excluído')}
          >
            Excluir
          </Button>
        )}
      </form>
    </Folha>
  )
}
