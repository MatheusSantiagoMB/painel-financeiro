import type { UseFormRegisterReturn } from 'react-hook-form'

interface Props<T extends string> {
  legenda: string
  opcoes: readonly { valor: T; nome: string; desabilitada?: boolean }[]
  registro: Pick<UseFormRegisterReturn, 'name' | 'onChange'> & Partial<UseFormRegisterReturn>
  /** Fora de um formulário, quem usa diz qual está marcada. */
  marcada?: T
}

/** Opções lado a lado, uma marcada por vez. */
export function Escolha<T extends string>({ legenda, opcoes, registro, marcada }: Props<T>) {
  return (
    <fieldset>
      <legend className="sr-only">{legenda}</legend>
      <div className="flex rounded-full bg-muted p-1">
        {opcoes.map(({ valor, nome, desabilitada }) => (
          <label
            key={valor}
            className="relative grid min-h-11 flex-1 cursor-pointer place-items-center rounded-full px-2 text-center text-sm text-muted-foreground has-checked:bg-primary has-checked:font-semibold has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring has-disabled:cursor-not-allowed has-disabled:opacity-50"
          >
            <input
              type="radio"
              value={valor}
              disabled={desabilitada}
              className="sr-only"
              {...(marcada !== undefined && { checked: marcada === valor })}
              {...registro}
            />
            {nome}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
