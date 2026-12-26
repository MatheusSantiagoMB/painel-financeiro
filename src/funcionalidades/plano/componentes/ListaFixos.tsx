import { Dinheiro } from '@/componentes/Dinheiro'
import { Selo } from '@/componentes/Selo'
import { formatarMes } from '@/dominio/datas'
import { terminou } from '@/dominio/plano'
import type { Fixo } from '../esquema'

interface Props {
  /** Contas e categorias arquivadas: o fixo continua lançando nelas até a pessoa trocar. */
  arquivadas: ReadonlySet<string>
  fixos: Fixo[]
  /** Nome da categoria e do cartão ou conta de cada uma. */
  nomes: ReadonlyMap<string, string>
  aoEscolher: (fixo: Fixo) => void
}

export function ListaFixos({ fixos, arquivadas, nomes, aoEscolher }: Props) {
  return (
    <ul className="flex flex-col">
      {fixos.map((fixo) => {
        const vale = fixo.ativa && !terminou(fixo)
        const onde = [nomes.get(fixo.categoriaId), nomes.get(fixo.contaId)].filter(Boolean)
        return (
          <li key={fixo.id}>
            <button
              type="button"
              onClick={() => aoEscolher(fixo)}
              className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center justify-between gap-4 rounded-2xl px-2 py-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
            >
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2 font-medium">
                  <span className="min-w-0 break-words">{fixo.descricao}</span>
                  {!vale && <Selo tom="pendente">{terminou(fixo) ? 'Terminou' : 'Inativa'}</Selo>}
                </span>
                <span className="block text-sm text-muted-foreground">
                  Dia {fixo.dia}, {onde.join(', ')}
                  {vale && fixo.fim && `, até ${formatarMes(fixo.fim)}`}
                </span>
                {vale && (arquivadas.has(fixo.contaId) || arquivadas.has(fixo.categoriaId)) && (
                  <span className="block text-sm text-destructive">
                    Usa conta ou categoria arquivada. Toque para trocar.
                  </span>
                )}
              </span>
              <Dinheiro
                centavos={fixo.valorCentavos}
                className={vale ? 'font-semibold' : 'text-muted-foreground'}
              />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
