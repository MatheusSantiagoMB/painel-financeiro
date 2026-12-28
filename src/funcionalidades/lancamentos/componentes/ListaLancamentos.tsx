import { ArrowRight } from 'lucide-react'
import { Dinheiro } from '@/componentes/Dinheiro'
import { IconeCategoria } from '@/componentes/IconeCategoria'
import { Selo } from '@/componentes/Selo'
import { formatarData } from '@/dominio/datas'
import type { Lancamento } from '../esquema'
import type { CategoriaOpcao, ContaOpcao } from '../opcoes'

interface Props {
  lancamentos: Lancamento[]
  /** O mês inteiro, para achar a outra ponta de uma transferência filtrada. */
  todos: Lancamento[]
  contas: ContaOpcao[]
  categorias: CategoriaOpcao[]
  hoje: string
  aoEscolher: (lancamento: Lancamento) => void
}

export function ListaLancamentos({
  lancamentos,
  todos,
  contas,
  categorias,
  hoje,
  aoEscolher,
}: Props) {
  const nomeDaConta = (id: string | undefined) =>
    contas.find((c) => c.id === id)?.nome ?? 'conta desconhecida'
  const dias = [...new Set(lancamentos.map((l) => l.data))]

  return (
    <div className="flex flex-col gap-6">
      {dias.map((dia) => (
        <section key={dia} aria-labelledby={`dia-${dia}`}>
          <h2 id={`dia-${dia}`} className="mb-1 font-semibold text-muted-foreground">
            {dia === hoje ? 'Hoje' : formatarData(dia)}
            {dia > hoje && ' (previsto)'}
          </h2>
          <ul>
            {lancamentos
              .filter((l) => l.data === dia)
              .map((lancamento) => {
                const categoria = categorias.find((c) => c.id === lancamento.categoriaId)
                const par = todos.find(
                  (l) =>
                    lancamento.transferenciaId !== null &&
                    l.transferenciaId === lancamento.transferenciaId &&
                    l.id !== lancamento.id,
                )
                const saiuDaqui = lancamento.valorCentavos < 0
                return (
                  <li key={lancamento.id}>
                    <button
                      type="button"
                      onClick={() => aoEscolher(lancamento)}
                      className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center gap-3 rounded-2xl px-2 py-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
                    >
                      {lancamento.tipo === 'transferencia' ? (
                        <span
                          aria-hidden="true"
                          className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"
                        >
                          <ArrowRight className="size-5" />
                        </span>
                      ) : (
                        <IconeCategoria
                          icone={categoria?.icone ?? 'etiqueta'}
                          cor={categoria?.cor ?? 'cinza'}
                        />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap gap-x-1.5 font-semibold">
                          <span className="min-w-0 break-words">{lancamento.descricao}</span>
                          {lancamento.parcelaNumero !== null && (
                            <span className="shrink-0 text-muted-foreground">
                              {lancamento.parcelaNumero}/{lancamento.parcelaTotal}
                            </span>
                          )}
                          {lancamento.origem === 'casa' && <Selo tom="casa">Casa</Selo>}
                        </span>
                        <span className="block text-sm leading-snug text-muted-foreground">
                          {lancamento.tipo === 'transferencia'
                            ? `De ${nomeDaConta(saiuDaqui ? lancamento.contaId : par?.contaId)} para ${nomeDaConta(saiuDaqui ? par?.contaId : lancamento.contaId)}`
                            : `${categoria?.nome ?? 'Sem categoria'}, ${nomeDaConta(lancamento.contaId)}`}
                          {lancamento.tipo === 'entrada' &&
                            categoria?.tipo === 'saida' &&
                            ' (estorno)'}
                          {lancamento.ocultoNasAnalises && ' (não conta)'}
                        </span>
                      </span>
                      <Dinheiro
                        centavos={lancamento.valorCentavos}
                        comSinal
                        className={
                          lancamento.tipo === 'transferencia' ? 'text-foreground' : 'font-semibold'
                        }
                      />
                    </button>
                  </li>
                )
              })}
          </ul>
        </section>
      ))}
    </div>
  )
}
