import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Dinheiro } from '@/componentes/Dinheiro'
import { Button } from '@/componentes/ui/button'
import { formatarData, formatarMes, mesDaData, nomeDoMes } from '@/dominio/datas'
import { resumoDoDevedor, ultimoMes } from '@/dominio/devedores'
import { mensagemDoErro } from '@/lib/erros'
import { useExcluirAnotacao } from '../api'
import type { Devedor, Divida } from '../esquema'
import { FolhaDevedor } from './FolhaDevedor'
import { FolhaDivida } from './FolhaDivida'
import { FolhaRecebimento } from './FolhaRecebimento'

interface Props {
  uid: string
  hoje: string
  devedor: Devedor
}

export function FichaDoDevedor({ uid, hoje, devedor }: Props) {
  const mesAtual = mesDaData(hoje)
  const { proximo, atrasadoCentavos, totalCentavos, adiantadoCentavos, meses } = resumoDoDevedor(
    devedor.dividas,
    devedor.recebimentos,
    mesAtual,
  )
  const [folha, setFolha] = useState<'pessoa' | 'compra' | 'recebi' | Divida | null>(null)
  const [apagando, setApagando] = useState<string | null>(null)
  const excluir = useExcluirAnotacao(uid)
  const fechar = () => setFolha(null)

  async function apagarRecebimento(id: string) {
    try {
      await excluir.mutateAsync({ nome: 'recebimentos', id })
      toast.success('Pagamento excluído')
      setApagando(null)
    } catch (falha) {
      toast.error(`Não foi excluído. ${mensagemDoErro(falha)}`)
    }
  }

  return (
    <article aria-label={devedor.nome} className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-4">
        <h2 className="min-w-0 text-xl font-semibold break-words">{devedor.nome}</h2>
        <Button variant="ghost" className="-mr-4" onClick={() => setFolha('pessoa')}>
          Editar
        </Button>
      </div>

      {proximo ? (
        <div>
          <p className="text-muted-foreground">Te deve em {nomeDoMes(proximo.mes)}</p>
          <Dinheiro
            centavos={proximo.faltaCentavos}
            className="text-4xl font-semibold tracking-tight"
          />
          {atrasadoCentavos > 0 && (
            <p role="status" className="mt-1 font-semibold text-destructive">
              Atrasado: <Dinheiro centavos={atrasadoCentavos} />
            </p>
          )}
          {totalCentavos > proximo.faltaCentavos && (
            <p className="mt-1 text-muted-foreground">
              Com as próximas parcelas, <Dinheiro centavos={totalCentavos} /> ao todo.
            </p>
          )}
        </div>
      ) : (
        <p className="text-lg">
          {devedor.dividas.length === 0 ? 'Nenhuma compra anotada.' : 'Tudo pago.'}
          {adiantadoCentavos > 0 && (
            <>
              {' '}
              Pagou <Dinheiro centavos={adiantadoCentavos} /> a mais.
            </>
          )}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        {proximo && <Button onClick={() => setFolha('recebi')}>Recebi</Button>}
        <Button variant={proximo ? 'outline' : 'default'} onClick={() => setFolha('compra')}>
          Anotar compra
        </Button>
      </div>

      {meses.length > 1 && (
        <dl aria-label="Mês a mês" className="flex flex-col">
          {meses.map((m) => (
            <div key={m.mes} className="flex justify-between gap-4 py-1.5">
              <dt className="text-muted-foreground">{formatarMes(m.mes)}</dt>
              <dd>
                <Dinheiro centavos={m.faltaCentavos} />
              </dd>
            </div>
          ))}
        </dl>
      )}

      {devedor.dividas.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">
            Compras ({devedor.dividas.length})
          </summary>
          <ul>
            {devedor.dividas.map((divida) => (
              <li key={divida.id}>
                <button
                  type="button"
                  onClick={() => setFolha(divida)}
                  className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center justify-between gap-4 rounded-lg px-2 text-left hover:bg-muted"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{divida.descricao}</span>
                    <span className="text-sm text-muted-foreground">
                      {divida.vezes === 1
                        ? formatarMes(divida.primeiroMes)
                        : `${divida.vezes} parcelas, até ${formatarMes(ultimoMes(divida))}`}
                    </span>
                  </span>
                  <Dinheiro centavos={divida.valorCentavos} />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {devedor.recebimentos.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">
            Pagamentos recebidos ({devedor.recebimentos.length})
          </summary>
          <ul>
            {devedor.recebimentos.map((r) => (
              <li key={r.id} className="flex min-h-12 items-center gap-3">
                <span className="flex-1">{formatarData(r.data)}</span>
                <Dinheiro centavos={r.valorCentavos} />
                {apagando === r.id ? (
                  <Button
                    variant="destructive"
                    disabled={excluir.isPending}
                    onClick={() => apagarRecebimento(r.id)}
                  >
                    Confirmar
                  </Button>
                ) : (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Excluir pagamento de ${formatarData(r.data)}`}
                    onClick={() => setApagando(r.id)}
                  >
                    <Trash2 className="size-5" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}

      {folha === 'pessoa' && <FolhaDevedor uid={uid} atual={devedor} aoFechar={fechar} />}
      {folha === 'recebi' && (
        <FolhaRecebimento
          uid={uid}
          hoje={hoje}
          devedor={devedor}
          sugeridoCentavos={proximo?.faltaCentavos}
          aoFechar={fechar}
        />
      )}
      {folha !== null && folha !== 'pessoa' && folha !== 'recebi' && (
        <FolhaDivida
          uid={uid}
          mesAtual={mesAtual}
          devedor={devedor}
          atual={folha === 'compra' ? undefined : folha}
          aoFechar={fechar}
        />
      )}
    </article>
  )
}
