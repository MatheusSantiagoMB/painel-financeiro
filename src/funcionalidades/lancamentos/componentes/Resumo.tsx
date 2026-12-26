import { Dinheiro } from '@/componentes/Dinheiro'
import type { Totais } from '@/dominio/lancamentos'

interface Props {
  realizado: Totais
  previsto: Totais
}

// Um futuro só de transferências ou ocultos não tem o que mostrar.
export function Resumo({ realizado, previsto }: Props) {
  return (
    <section aria-label="Totais" className="pb-1">
      <dl className="flex flex-wrap items-end gap-x-8 gap-y-3">
        <div className="basis-full sm:basis-auto">
          <dt className="text-sm text-muted-foreground">Resultado</dt>
          <dd className="text-3xl font-semibold tracking-tight">
            <Dinheiro centavos={realizado.resultadoCentavos} comSinal />
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Entradas</dt>
          <dd className="text-lg">
            <Dinheiro centavos={realizado.entradasCentavos} comSinal />
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Gastos</dt>
          <dd className="text-lg">
            <Dinheiro centavos={-realizado.gastosCentavos} comSinal />
          </dd>
        </div>
      </dl>
      {(previsto.entradasCentavos !== 0 || previsto.gastosCentavos !== 0) && (
        <p className="mt-3 text-sm text-muted-foreground">
          Ainda previsto: entradas de{' '}
          <Dinheiro centavos={previsto.entradasCentavos} className="text-foreground" /> e gastos de{' '}
          <Dinheiro centavos={previsto.gastosCentavos} className="text-foreground" />.
        </p>
      )}
    </section>
  )
}
