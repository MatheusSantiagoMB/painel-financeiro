import { type ReactNode, useId } from 'react'
import type { UseFormRegisterReturn } from 'react-hook-form'
import type { Cor, Icone } from '@/lib/aparencia'
import { IconeCategoria } from './IconeCategoria'

export interface CategoriaDesenhada {
  id: string
  nome: string
  icone: Icone
  cor: Cor
}

interface Props {
  categorias: readonly CategoriaDesenhada[]
  registro: Pick<UseFormRegisterReturn, 'name' | 'onChange'> & Partial<UseFormRegisterReturn>
  /** Fora de um formulário, quem usa diz qual está marcada. */
  marcada?: string
  erro?: string | undefined
  /** Outras escolhas do mesmo campo, abaixo dos desenhos. */
  children?: ReactNode
}

/** Escolher pelo desenho: um toque, sem abrir lista. */
export function EscolhaCategoria({ categorias, registro, marcada, erro, children }: Props) {
  const idDoErro = useId()
  return (
    <fieldset aria-describedby={erro ? idDoErro : undefined}>
      <legend className="mb-2 font-semibold">Categoria</legend>
      {erro && (
        <p id={idDoErro} className="mb-2 text-destructive">
          {erro}
        </p>
      )}
      <OpcoesDeCategoria
        categorias={categorias}
        registro={registro}
        {...(marcada !== undefined && { marcada })}
      />
      {children}
    </fieldset>
  )
}

export function OpcoesDeCategoria({
  categorias,
  registro,
  marcada,
}: Pick<Props, 'categorias' | 'registro' | 'marcada'>) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {categorias.map(({ id, nome, icone, cor }) => (
        <label
          key={id}
          className="relative flex min-h-24 min-w-0 cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 bg-card px-1 py-2.5 text-center text-sm leading-tight hover:bg-muted has-checked:border-ring has-checked:bg-muted has-checked:font-semibold has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
        >
          <input
            type="radio"
            value={id}
            className="sr-only"
            {...(marcada !== undefined && { checked: marcada === id })}
            {...registro}
          />
          <IconeCategoria icone={icone} cor={cor} />
          <span className="w-full break-words hyphens-auto">{nome}</span>
        </label>
      ))}
    </div>
  )
}
