import { Dinheiro } from '@/componentes/Dinheiro'
import { IconeCategoria } from '@/componentes/IconeCategoria'
import { Selo } from '@/componentes/Selo'
import { ehDeTodos, partesDaDespesa } from '@/dominio/casa'
import { formatarDia } from '@/dominio/datas'
import { CATEGORIAS_DA_CASA, type Despesa, type Pessoa } from '../esquema'

interface Props {
  despesas: Despesa[]
  eu: Pessoa
  pessoas: Pessoa[]
  aoEscolher: (despesa: Despesa) => void
}

/** Em cada linha: o que é, quem lançou, quem paga e quanto cabe a quem está olhando. */
export function ListaDespesas({ despesas, eu, pessoas, aoEscolher }: Props) {
  const nome = (id: string) => pessoas.find((p) => p.pessoaId === id)?.nome ?? 'quem saiu da casa'
  const todos = pessoas.filter((p) => p.ativa).map((p) => p.pessoaId)

  function quemPaga(divisao: string[]) {
    if (todos.length > 1 && ehDeTodos(divisao, todos)) return 'Todos'
    return divisao.map((id) => (id === eu.pessoaId ? 'Você' : nome(id))).join(', ')
  }

  return (
    <ul>
      {despesas.map((despesa) => {
        const categoria = CATEGORIAS_DA_CASA.find((c) => c.id === despesa.categoria)
        const minha = partesDaDespesa(despesa)[eu.pessoaId]
        const conteudo = (
          <>
            <IconeCategoria
              icone={categoria?.icone ?? 'etiqueta'}
              cor={categoria?.cor ?? 'cinza'}
            />
            <span className="min-w-0 flex-1">
              <span className="block font-medium break-words">{despesa.nome}</span>
              <span className="block text-sm text-muted-foreground">
                {formatarDia(despesa.data)}, lançada por{' '}
                {despesa.lancadoPorId === eu.pessoaId ? 'você' : nome(despesa.lancadoPorId)}
              </span>
              <span className="mt-1 block">
                <Selo tom={minha === undefined ? 'pendente' : 'casa'}>
                  {quemPaga(despesa.divisao)}
                </Selo>
              </span>
            </span>
            <span className="shrink-0 text-right">
              <Dinheiro
                centavos={minha ?? despesa.valorCentavos}
                className={minha === undefined ? 'text-muted-foreground' : 'font-semibold'}
              />
              {minha !== undefined && minha !== despesa.valorCentavos && (
                <span className="block text-sm text-muted-foreground">
                  de <Dinheiro centavos={despesa.valorCentavos} />
                </span>
              )}
            </span>
          </>
        )
        const linha = '-mx-2 flex min-h-16 items-center gap-3 rounded-2xl px-2 py-2.5 text-left'
        return (
          <li key={despesa.id}>
            {eu.lanca || despesa.lancadoPorId === eu.pessoaId ? (
              <button
                type="button"
                onClick={() => aoEscolher(despesa)}
                className={`${linha} w-[calc(100%+1rem)] outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring`}
              >
                {conteudo}
              </button>
            ) : (
              <div className={linha}>{conteudo}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
