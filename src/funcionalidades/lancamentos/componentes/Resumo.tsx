import { Dinheiro } from '@/componentes/Dinheiro'
import type { Totais } from '@/dominio/lancamentos'

interface Props {
  realizado: Totais
  previsto: Totais
}

// Um futuro só de transferências ou ocultos não tem o que mostrar.
export function Resumo({ realizado, previsto }: Props) {
  return (
    <section aria-label="Totais">
      <p className="text-muted-foreground">Gastos até hoje</p>
      <Dinheiro
        centavos={realizado.gastosCentavos}
        className="text-3xl font-semibold tracking-tight"
      />
      <p className="text-sm text-muted-foreground">
        Entradas de <Dinheiro centavos={realizado.entradasCentavos} className="text-foreground" />
        {previsto.gastosCentavos !== 0 && (
          <>
            {' '}
            e mais <Dinheiro centavos={previsto.gastosCentavos} className="text-foreground" /> em
            gastos previstos
          </>
        )}
        {previsto.entradasCentavos !== 0 && (
          <>
            {' '}
            e <Dinheiro centavos={previsto.entradasCentavos} className="text-foreground" /> a entrar
          </>
        )}
        .
      </p>
    </section>
  )
}
