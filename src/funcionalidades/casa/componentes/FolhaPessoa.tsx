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
import { novoId } from '@/lib/firebase'
import { useMudarAcesso, useSalvarPessoa } from '../api'
import { type DadosPessoa, formularioPessoa, type Pessoa } from '../esquema'

interface Props {
  pessoas: Pessoa[]
  pessoa?: Pessoa | undefined
  /** Quem está começando a casa: o e-mail é o da conta que está aberta. */
  primeira?: { nome: string; email: string } | undefined
  aoFechar: () => void
}

export function FolhaPessoa({ pessoas, pessoa, primeira, aoFechar }: Props) {
  const [pessoaId] = useState(() => pessoa?.pessoaId ?? novoId())
  const [erro, setErro] = useState<unknown>(null)
  const [confirmando, setConfirmando] = useState(false)
  const salvar = useSalvarPessoa()
  const acesso = useMudarAcesso()
  const emailFixo = primeira !== undefined || pessoa?.administra === true
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof formularioPessoa>, unknown, DadosPessoa>({
    resolver: zodResolver(formularioPessoa),
    defaultValues: {
      nome: pessoa?.nome ?? primeira?.nome ?? '',
      email: pessoa?.email ?? primeira?.email ?? '',
      lanca: pessoa?.lanca ?? false,
    },
  })
  const ocupada = isSubmitting || acesso.isPending

  async function aoEnviar(dados: DadosPessoa) {
    if (pessoas.some((p) => p.email === dados.email && p.pessoaId !== pessoaId)) {
      setError('email', { message: 'Este e-mail já está na casa' })
      return
    }
    setErro(null)
    try {
      await salvar.mutateAsync({
        pessoaId,
        anterior: pessoa,
        administra: pessoa?.administra ?? primeira !== undefined,
        dados,
      })
      toast.success(pessoa ? 'Pessoa salva' : `${dados.nome} faz parte da casa`)
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  async function mudarAcesso(alvo: Pessoa) {
    setErro(null)
    try {
      await acesso.mutateAsync({ pessoa: alvo, ativa: !alvo.ativa })
      toast.success(alvo.ativa ? 'Acesso retirado' : 'Acesso devolvido')
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  return (
    <Folha
      titulo={primeira ? 'Comece por você' : pessoa ? 'Editar pessoa' : 'Convidar pessoa'}
      aoFechar={aoFechar}
      ocupada={ocupada}
      aoAbrir={() => setFocus('nome')}
    >
      <form onSubmit={handleSubmit(aoEnviar)} noValidate className="flex flex-col gap-5">
        <Campo rotulo="Nome" erro={errors.nome?.message} ajuda="Como aparece na divisão.">
          {(controle) => <Input {...controle} {...register('nome')} autoComplete="off" />}
        </Campo>
        <Campo
          rotulo="E-mail da conta Google"
          erro={errors.email?.message}
          ajuda={
            emailFixo
              ? 'O da conta com que você entrou.'
              : pessoa
                ? 'Com outro e-mail, a pessoa entra em outra conta e começa um painel individual novo.'
                : 'A pessoa entra no site com esta conta Google. Ela não vê o seu painel, nem você o dela.'
          }
        >
          {(controle) => (
            <Input
              {...controle}
              {...register('email')}
              type="email"
              readOnly={emailFixo}
              autoComplete="off"
              autoCapitalize="none"
            />
          )}
        </Campo>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" {...register('lanca')} className="size-5 accent-ring" />
          Lança e divide as faturas
        </label>
        <ErroAoSalvar erro={erro} />
        <Button type="submit" size="lg" className="text-base" disabled={ocupada}>
          {isSubmitting ? 'Salvando…' : 'Salvar pessoa'}
        </Button>
        {confirmando && (
          <p>
            Sem acesso, {pessoa?.nome} deixa de ver a casa, mas continua com o próprio painel
            individual. Nada é apagado: devolvendo o acesso, a casa volta.
          </p>
        )}
        {pessoa && !pessoa.administra && (
          <Button
            type="button"
            variant={confirmando ? 'destructive' : 'ghost'}
            disabled={ocupada}
            onClick={() =>
              pessoa.ativa && !confirmando ? setConfirmando(true) : mudarAcesso(pessoa)
            }
          >
            {!pessoa.ativa
              ? 'Devolver o acesso'
              : confirmando
                ? 'Tirar o acesso mesmo assim'
                : 'Tirar o acesso'}
          </Button>
        )}
      </form>
    </Folha>
  )
}
