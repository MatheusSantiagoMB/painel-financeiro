import { Barra } from '@/componentes/Barra'
import { Dinheiro } from '@/componentes/Dinheiro'
import { dataNoMes, formatarData, mesDaData } from '@/dominio/datas'
import { mesPassado, type SituacaoDoTeto, situacaoDoTeto } from '@/dominio/plano'

const AVISOS: Record<NonNullable<SituacaoDoTeto['aviso']>, string> = {
  perto: 'Mais de 80% do teto já foi usado.',
  acabou: 'O teto do mês acabou.',
  passou: 'O teto do mês foi ultrapassado.',
}

interface Props {
  limiteCentavos: number
  gastoCentavos: number
  hoje: string
}

export function Teto({ limiteCentavos, gastoCentavos, hoje }: Props) {
  const { restaCentavos, porSemanaCentavos, percentual, aviso } = situacaoDoTeto(
    limiteCentavos,
    gastoCentavos,
    hoje,
  )
  const fim = formatarData(dataNoMes(mesDaData(hoje), 31)).slice(0, 5)
  return (
    <div className="flex flex-col gap-3">
      <p>
        <span className="block text-muted-foreground">
          {restaCentavos < 0 ? 'Passou do teto em' : 'Ainda pode gastar'}
        </span>
        <Dinheiro
          centavos={Math.abs(restaCentavos)}
          className="text-5xl font-semibold tracking-tight"
        />
      </p>
      <Barra
        rotulo="Teto usado"
        percentual={percentual}
        alerta={aviso === 'passou' || aviso === 'acabou'}
        hoje={mesPassado(hoje)}
      />
      <p className="text-muted-foreground">
        <Dinheiro centavos={gastoCentavos} className="text-foreground" /> de{' '}
        <Dinheiro centavos={limiteCentavos} className="text-foreground" /> ({percentual}%). O risco
        na barra é o dia de hoje.
      </p>
      {porSemanaCentavos > 0 && (
        <p>
          {porSemanaCentavos === restaCentavos ? (
            `Última semana: é para usar até ${fim}.`
          ) : (
            <>
              Dá <Dinheiro centavos={porSemanaCentavos} className="font-semibold" /> por semana até{' '}
              {fim}.
            </>
          )}
        </p>
      )}
      {aviso && (
        <p role="status" className="font-semibold text-destructive">
          {AVISOS[aviso]}
        </p>
      )}
    </div>
  )
}
