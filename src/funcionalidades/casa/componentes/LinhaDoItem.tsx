import { Pencil } from 'lucide-react'
import { Dinheiro } from '@/componentes/Dinheiro'
import { Button } from '@/componentes/ui/button'
import { dividirItem } from '@/dominio/casa'
import { formatarData } from '@/dominio/datas'
import type { Item, Pessoa } from '../esquema'
import { EscolhaDivisao } from './EscolhaDivisao'

interface Props {
  item: Item
  pessoas: Pessoa[]
  /** Com mais de um cartão na mesma fatura, mostra o final de cada um. */
  mostrarCartao: boolean
  /** De quem mostrar a parte, quando a lista está filtrada por uma pessoa. */
  pessoaId?: string | undefined
  /** Ausente para quem só acompanha. */
  edicao?: { aoDividir: (divisao: string[] | null) => void; aoEditar: () => void } | undefined
}

export function LinhaDoItem({ item, pessoas, mostrarCartao, pessoaId, edicao }: Props) {
  const detalhes = [
    formatarData(item.data),
    item.parcelaNumero && `parcela ${item.parcelaNumero} de ${item.parcelaTotal}`,
    item.valorCentavos < 0 && 'estorno',
    mostrarCartao && item.finalCartao && `cartão final ${item.finalCartao}`,
  ].filter(Boolean)
  const nomes = (item.divisao ?? []).map(
    (id) => pessoas.find((p) => p.pessoaId === id)?.nome ?? 'quem saiu',
  )
  const parte = pessoaId ? dividirItem(item)[pessoaId] : undefined

  return (
    <li
      id={`item-${item.id}`}
      tabIndex={-1}
      className="flex scroll-mt-4 flex-col gap-2.5 border-b py-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{item.descricao}</p>
          <p className="text-sm text-muted-foreground">{detalhes.join(', ')}</p>
        </div>
        <Dinheiro centavos={item.valorCentavos} className="py-0.5 font-semibold" />
        {edicao && (
          <Button
            variant="ghost"
            size="icon"
            className="-mt-2 -mr-3"
            aria-label={`Editar ${item.descricao}`}
            onClick={edicao.aoEditar}
          >
            <Pencil className="size-4" />
          </Button>
        )}
      </div>
      {edicao ? (
        <>
          <EscolhaDivisao
            legenda={`De quem é ${item.descricao}`}
            divisao={item.divisao}
            pessoas={pessoas}
            aoMudar={edicao.aoDividir}
          />
          {item.sugerida && (
            <p className="text-sm text-muted-foreground">Marcado igual à última vez. Confira.</p>
          )}
        </>
      ) : (
        <p className="text-sm">
          {nomes.length === 0 ? 'Ainda sem divisão' : nomes.join(', ')}
          {nomes.length > 1 && parte !== undefined && (
            <>
              {' '}
              (parte: <Dinheiro centavos={parte} />)
            </>
          )}
        </p>
      )}
    </li>
  )
}
