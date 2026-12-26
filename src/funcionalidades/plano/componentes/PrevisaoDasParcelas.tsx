import { Dinheiro } from '@/componentes/Dinheiro'
import { mesCurto } from '@/dominio/datas'
import type { MesDaPrevisao } from '@/dominio/parceladas'

interface Props {
  previsao: MesDaPrevisao[]
  /** O nome de quem mais parcela nos meus cartões. Nulo se for tudo meu. */
  outros: string | null
}

export function PrevisaoDasParcelas({ previsao, outros }: Props) {
  return (
    <table className="w-full">
      <thead>
        <tr className="text-sm text-muted-foreground *:pb-2 *:font-normal">
          <th scope="col" className="text-left">
            Mês
          </th>
          <th scope="col" className="text-right">
            Minhas
          </th>
          {outros && (
            <th scope="col" className="pl-3 text-right break-words">
              {outros}
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {previsao.map(({ mes, minhasCentavos, deOutrosCentavos }) => (
          <tr key={mes} className="border-t *:py-2.5">
            <th scope="row" className="text-left font-normal whitespace-nowrap">
              {mesCurto(mes)}
            </th>
            <td className="text-right">
              <Dinheiro centavos={minhasCentavos} className="font-semibold" />
            </td>
            {outros && (
              <td className="pl-3 text-right text-terceiro">
                <Dinheiro centavos={deOutrosCentavos} className="font-semibold" />
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
