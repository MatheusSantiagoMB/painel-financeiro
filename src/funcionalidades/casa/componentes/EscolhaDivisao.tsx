import { cn } from 'cn'
import { alternarPessoa, ehDeTodos } from '@/dominio/casa'
import type { Pessoa } from '../esquema'

interface Props {
  /** Diz a quem usa leitor de tela qual compra está sendo dividida. */
  legenda: string
  divisao: string[] | null
  pessoas: Pessoa[]
  aoMudar: (divisao: string[] | null) => void
}

/** Um toque resolve: "Todos" divide igual; um nome deixa o item só com a pessoa. */
export function EscolhaDivisao({ legenda, divisao, pessoas, aoMudar }: Props) {
  const ativas = pessoas.filter((p) => p.ativa)
  const todos = ativas.map((p) => p.pessoaId)
  const deTodos = todos.length > 1 && ehDeTodos(divisao, todos)
  // Quem saiu da casa continua aparecendo nos itens antigos em que está.
  const visiveis = pessoas.filter((p) => p.ativa || divisao?.includes(p.pessoaId))
  return (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="sr-only">{legenda}</legend>
      {todos.length > 1 && (
        <Opcao marcada={deTodos} aoTocar={() => aoMudar(deTodos ? null : todos)}>
          Todos
        </Opcao>
      )}
      {visiveis.map((p) => (
        <Opcao
          key={p.pessoaId}
          marcada={!deTodos && (divisao?.includes(p.pessoaId) ?? false)}
          aoTocar={() => aoMudar(alternarPessoa(divisao, p.pessoaId, todos))}
        >
          {p.nome}
        </Opcao>
      ))}
    </fieldset>
  )
}

function Opcao(props: { marcada: boolean; aoTocar: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={props.marcada}
      onClick={props.aoTocar}
      className={cn(
        'min-h-11 max-w-40 truncate rounded-full border px-4 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring',
        props.marcada
          ? 'border-foreground bg-foreground font-semibold text-background'
          : 'border-input bg-card hover:bg-muted',
      )}
    >
      {props.children}
    </button>
  )
}
