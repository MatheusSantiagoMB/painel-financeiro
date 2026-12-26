import { Dinheiro } from '@/componentes/Dinheiro'
import { dataNoMes, formatarMes, somarMesesAoMes } from '@/dominio/datas'
import { terminou } from '@/dominio/plano'
import type { Fixo } from '../esquema'

function situacao(fixo: Fixo, hoje: string): string {
  if (terminou(fixo)) return 'terminou'
  if (!fixo.ativa) return 'pausado'
  const proximo = somarMesesAoMes(fixo.geradoAte, 1)
  const quando =
    dataNoMes(proximo, fixo.dia) <= hoje ? 'lançando agora' : `próximo em ${formatarMes(proximo)}`
  const fim = fixo.fim ? `, até ${formatarMes(fixo.fim)}` : ''
  return `dia ${fixo.dia}, ${quando}${fim}`
}

interface Props {
  /** Contas e categorias arquivadas: o fixo continua lançando nelas até a pessoa trocar. */
  arquivadas: ReadonlySet<string>
  fixos: Fixo[]
  hoje: string
  aoEscolher: (fixo: Fixo) => void
}

export function ListaFixos({ fixos, hoje, arquivadas, aoEscolher }: Props) {
  return (
    <ul className="flex flex-col">
      {fixos.map((fixo) => (
        <li key={fixo.id}>
          <button
            type="button"
            onClick={() => aoEscolher(fixo)}
            className="flex min-h-14 w-full items-center justify-between gap-4 py-2 text-left rounded-2xl hover:bg-muted"
          >
            <span className="min-w-0">
              <span className="block font-medium break-words">{fixo.descricao}</span>
              <span className="text-sm text-muted-foreground">{situacao(fixo, hoje)}</span>
              {fixo.ativa &&
                !terminou(fixo) &&
                (arquivadas.has(fixo.contaId) || arquivadas.has(fixo.categoriaId)) && (
                  <span className="block text-sm text-destructive">
                    Usa conta ou categoria arquivada. Toque para trocar.
                  </span>
                )}
            </span>
            <Dinheiro
              centavos={fixo.tipo === 'saida' ? -fixo.valorCentavos : fixo.valorCentavos}
              comSinal
            />
          </button>
        </li>
      ))}
    </ul>
  )
}
