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
import { JaUsaOApp, useConvidar } from '../api'
import { type DadosConvite, formularioConvite } from '../esquema'

interface Props {
  meuEmail: string | null
  aoFechar: () => void
}

export function FolhaConvite({ meuEmail, aoFechar }: Props) {
  const [erro, setErro] = useState<unknown>(null)
  const convidar = useConvidar()
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof formularioConvite>, unknown, DadosConvite>({
    resolver: zodResolver(formularioConvite),
    defaultValues: { nome: '', email: '' },
  })

  async function aoEnviar(dados: DadosConvite) {
    setErro(null)
    if (dados.email === meuEmail?.toLowerCase()) {
      setError('email', { message: 'Este é o seu e-mail' }, { shouldFocus: true })
      return
    }
    try {
      await convidar.mutateAsync(dados)
      toast.success(`${dados.nome} já pode entrar no app`)
      aoFechar()
    } catch (falha) {
      if (falha instanceof JaUsaOApp) {
        setError('email', { message: 'Esta pessoa já usa o app' }, { shouldFocus: true })
      } else setErro(falha)
    }
  }

  return (
    <Folha
      titulo="Convidar para o app"
      aoFechar={aoFechar}
      ocupada={isSubmitting}
      aoAbrir={() => setFocus('nome')}
    >
      <form onSubmit={handleSubmit(aoEnviar)} noValidate className="flex flex-col gap-5">
        <p className="text-muted-foreground">
          A pessoa ganha um painel só dela e não vê a sua casa. Se quiser, ela cria a casa dela e
          convida a família.
        </p>
        <Campo rotulo="Nome" erro={errors.nome?.message}>
          {(controle) => <Input {...controle} {...register('nome')} autoComplete="off" />}
        </Campo>
        <Campo
          rotulo="E-mail da conta Google"
          erro={errors.email?.message}
          ajuda="O app não envia mensagem: mande você o endereço do site para ela."
        >
          {(controle) => (
            <Input
              {...controle}
              {...register('email')}
              type="email"
              autoComplete="off"
              autoCapitalize="none"
            />
          )}
        </Campo>
        <ErroAoSalvar erro={erro} />
        <Button type="submit" size="lg" className="text-base" disabled={isSubmitting}>
          {isSubmitting ? 'Convidando…' : 'Convidar'}
        </Button>
      </form>
    </Folha>
  )
}
