import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Campo } from '@/componentes/Campo'
import { Escolha } from '@/componentes/Escolha'
import { ErroAoSalvar } from '@/componentes/Estados'
import { IconeCategoria } from '@/componentes/IconeCategoria'
import { Button } from '@/componentes/ui/button'
import { Input } from '@/componentes/ui/input'
import type { TipoCategoria } from '@/dominio/lancamentos'
import { CORES, ICONES, NOMES_DAS_CORES, NOMES_DOS_ICONES } from '@/lib/aparencia'
import { novoId } from '@/lib/firebase'
import { type Categoria, type DadosCategoria, formularioCategoria } from '../esquema'

interface Props {
  categoria?: Categoria | undefined
  tipoInicial: TipoCategoria
  aoSalvar: (id: string, dados: DadosCategoria) => Promise<unknown>
}

const OPCAO =
  'relative cursor-pointer rounded-full p-0.5 has-checked:ring-3 has-checked:ring-ring has-focus-visible:outline-3 has-focus-visible:outline-offset-4'

export function FormularioCategoria({ categoria, tipoInicial, aoSalvar }: Props) {
  const [id] = useState(() => categoria?.id ?? novoId())
  const [erro, setErro] = useState<unknown>(null)
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<DadosCategoria>({
    resolver: zodResolver(formularioCategoria),
    defaultValues: {
      nome: categoria?.nome ?? '',
      tipo: categoria?.tipo ?? tipoInicial,
      icone: categoria?.icone ?? 'etiqueta',
      cor: categoria?.cor ?? 'azul',
    },
  })
  const cor = watch('cor')
  const icone = watch('icone')

  async function salvar(dados: DadosCategoria) {
    setErro(null)
    try {
      await aoSalvar(id, dados)
    } catch (falha) {
      setErro(falha)
    }
  }

  return (
    <form onSubmit={handleSubmit(salvar)} noValidate className="flex flex-col gap-5">
      {categoria ? (
        // Trocar o tipo mudaria o sentido dos lançamentos antigos (gasto viraria estorno).
        <input type="hidden" {...register('tipo')} />
      ) : (
        <Escolha
          legenda="Tipo da categoria"
          registro={register('tipo')}
          opcoes={[
            { valor: 'saida', nome: 'De gasto' },
            { valor: 'entrada', nome: 'De entrada' },
          ]}
        />
      )}
      <Campo rotulo="Nome da categoria" erro={errors.nome?.message}>
        {(controle) => (
          <Input {...controle} {...register('nome')} placeholder="Ex.: Pets" autoComplete="off" />
        )}
      </Campo>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Ícone</legend>
        <div className="grid grid-cols-6 justify-items-center gap-2 sm:grid-cols-8">
          {ICONES.map((opcao) => (
            <label key={opcao} className={OPCAO}>
              <input type="radio" value={opcao} {...register('icone')} className="sr-only" />
              <span className="sr-only">{NOMES_DOS_ICONES[opcao]}</span>
              <IconeCategoria icone={opcao} cor={cor} />
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Cor</legend>
        <div className="grid grid-cols-6 justify-items-center gap-2 sm:grid-cols-8">
          {CORES.map((opcao) => (
            <label key={opcao} className={OPCAO}>
              <input type="radio" value={opcao} {...register('cor')} className="sr-only" />
              <span className="sr-only">{NOMES_DAS_CORES[opcao]}</span>
              <IconeCategoria icone={icone} cor={opcao} />
            </label>
          ))}
        </div>
      </fieldset>
      <ErroAoSalvar erro={erro} />
      <Button type="submit" size="lg" className="text-base" disabled={isSubmitting}>
        {isSubmitting ? 'Salvando…' : 'Salvar categoria'}
      </Button>
    </form>
  )
}
