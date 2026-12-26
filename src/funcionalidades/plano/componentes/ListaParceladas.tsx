import { Link } from '@tanstack/react-router'
import { Dinheiro } from '@/componentes/Dinheiro'
import { Selo } from '@/componentes/Selo'
import { nomeDoMes } from '@/dominio/datas'
import { estaCorrendo, type Parcelada } from '@/dominio/parceladas'
import type { Fixo } from '../esquema'

interface Props {
  parceladas: Parcelada<Fixo>[]
  /** Nome do cartão ou conta de cada uma. */
  nomes: ReadonlyMap<string, string>
  aoEscolher: (fixo: Fixo) => void
}

const CLASSE =
  '-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center justify-between gap-4 rounded-2xl px-2 py-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring'

const mesCurto = (mes: string) => `${nomeDoMes(mes).slice(0, 3)}/${mes.slice(0, 4)}`

/** A compra abre a fatura da próxima parcela; o gasto fixo com fim abre o próprio cadastro. */
export function ListaParceladas({ parceladas, nomes, aoEscolher }: Props) {
  return (
    <ul className="flex flex-col">
      {parceladas.map((parcelada) => {
        const { id, fixo, contaId, faturaMes } = parcelada
        const linha = <Linha parcelada={parcelada} onde={nomes.get(contaId)} />
        return (
          <li key={id}>
            {fixo ? (
              <button type="button" onClick={() => aoEscolher(fixo)} className={CLASSE}>
                {linha}
              </button>
            ) : (
              <Link
                to="/cartoes"
                search={{ cartao: contaId, mes: faturaMes ?? undefined }}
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

function Linha({ parcelada, onde }: { parcelada: Parcelada<Fixo>; onde: string | undefined }) {
  const { descricao, faltam, total, termina, porMesCentavos } = parcelada
  const correndo = estaCorrendo(parcelada)
  return (
    <>
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2 font-medium">
          <span className="min-w-0 break-words">{descricao}</span>
          {!correndo && <Selo tom="pendente">{faltam === 0 ? 'Terminou' : 'Inativa'}</Selo>}
        </span>
        {faltam > 0 && (
          <span className="block text-sm">
            {faltam === 1 ? 'Falta 1' : `Faltam ${faltam}`}
            {total !== null && ` de ${total}`}, até {mesCurto(termina)}
          </span>
        )}
        <span className="block text-sm text-muted-foreground">{onde}</span>
      </span>
      <Dinheiro
        centavos={porMesCentavos}
        className={correndo ? 'font-semibold' : 'text-muted-foreground'}
      />
    </>
  )
}
