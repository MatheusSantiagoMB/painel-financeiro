import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { Dinheiro } from '@/componentes/Dinheiro'
import { Selo } from '@/componentes/Selo'
import { mesCurto } from '@/dominio/datas'
import { estaCorrendo, type Parcelada } from '@/dominio/parceladas'
import type { Fixo } from '../esquema'

interface Props {
  parceladas: Parcelada<Fixo>[]
  /** De outra pessoa: a cor muda, para nunca parecer minha. */
  deOutro?: boolean
  /** Nome do cartão ou conta de cada uma. */
  nomes: ReadonlyMap<string, string>
  aoEscolher?: (fixo: Fixo) => void
}

const CLASSE =
  '-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center justify-between gap-4 rounded-2xl px-2 py-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring'

/** A compra abre a fatura da próxima parcela; o gasto fixo com fim abre o próprio cadastro. */
export function ListaParceladas({ parceladas, deOutro = false, nomes, aoEscolher }: Props) {
  return (
    <ul className="flex flex-col">
      {parceladas.map((parcelada) => {
        const { id, fixo, contaId, parcelas } = parcelada
        const linha = (
          <Linha parcelada={parcelada} deOutro={deOutro} onde={nomes.get(contaId ?? '')} />
        )
        return (
          <li key={id}>
            {fixo ? (
              <button type="button" onClick={() => aoEscolher?.(fixo)} className={CLASSE}>
                {linha}
              </button>
            ) : (
              <Link
                to="/cartoes"
                search={{ cartao: contaId ?? undefined, mes: parcelas[0]?.mes }}
                className={CLASSE}
              >
                {linha}
              </Link>
            )}
          </li>
        )
      })}
    </ul>
  )
}

interface PropsDaLinha {
  parcelada: Parcelada<Fixo>
  deOutro: boolean
  onde: string | undefined
}

function Linha({ parcelada, deOutro, onde }: PropsDaLinha) {
  const { descricao, parcelas, total } = parcelada
  const faltam = parcelas.length
  const proxima = parcelas[0] ?? { centavos: parcelada.fixo?.valorCentavos ?? 0 }
  const ultima = parcelas.at(-1)
  const correndo = estaCorrendo(parcelada)
  return (
    <>
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2 font-medium">
          <span className="min-w-0 break-words">{descricao}</span>
          {!correndo && <Selo tom="pendente">{faltam === 0 ? 'Terminou' : 'Inativa'}</Selo>}
        </span>
        {ultima && (
          <span className="block text-sm">
            {faltam === 1 ? 'Falta 1' : `Faltam ${faltam}`}
            {total !== null && ` de ${total}`}, até {mesCurto(ultima.mes)}
          </span>
        )}
        <span className="block text-sm text-muted-foreground">{onde}</span>
      </span>
      <Dinheiro
        centavos={proxima.centavos}
        className={cn(
          correndo ? 'font-semibold' : 'text-muted-foreground',
          deOutro && 'text-terceiro',
        )}
      />
    </>
  )
}
