import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Dinheiro } from '@/componentes/Dinheiro'
import { Selo } from '@/componentes/Selo'
import { Button } from '@/componentes/ui/button'
import { formatarData, formatarMes, mesDaData, nomeDoMes } from '@/dominio/datas'
import {
  type MesDevido,
  mesesDevidos,
  parcelaNoMes,
  resumoDoDevedor,
  ultimoMes,
} from '@/dominio/devedores'
import { mensagemDoErro } from '@/lib/erros'
import { novoId } from '@/lib/firebase'
import { useExcluirAnotacao, useSalvarRecebimento } from '../api'
import type { Devedor, Divida } from '../esquema'
import { FolhaDevedor } from './FolhaDevedor'
import { type Cadastros, FolhaDivida } from './FolhaDivida'
import { FolhaRecebimento } from './FolhaRecebimento'

interface Props extends Cadastros {
  uid: string
  hoje: string
  devedor: Devedor
  pessoas: Devedor[]
}

export function FichaDoDevedor({ uid, hoje, devedor, pessoas, contas, categorias }: Props) {
  const mesAtual = mesDaData(hoje)
  const { proximo, atrasadoCentavos, totalCentavos, adiantadoCentavos } = resumoDoDevedor(
    devedor.dividas,
    devedor.recebimentos,
    mesAtual,
  )
  const meses = mesesDevidos(devedor.dividas, devedor.recebimentos)
  // Os recebidos há muito tempo não ajudam: fica só o último.
  const primeiroPendente = meses.findIndex((m) => m.faltaCentavos > 0)
  const visiveis =
    primeiroPendente < 0 ? meses.slice(-1) : meses.slice(Math.max(0, primeiroPendente - 1))
  const [folha, setFolha] = useState<'pessoa' | 'compra' | 'recebi' | Divida | null>(null)
  const [apagando, setApagando] = useState<string | null>(null)
  // Repetir depois de uma falha usa o mesmo id e não anota duas vezes.
  const [idDoRecebimento, setIdDoRecebimento] = useState(novoId)
  const receber = useSalvarRecebimento(uid)
  const excluir = useExcluirAnotacao(uid)
  const fechar = () => setFolha(null)

  async function marcarRecebido({ mes, faltaCentavos }: MesDevido) {
    const id = idDoRecebimento
    try {
      await receber.mutateAsync({
        id,
        devedorId: devedor.id,
        novo: true,
        dados: { valorCentavos: faltaCentavos, data: hoje },
      })
      setIdDoRecebimento(novoId())
      toast.success(`${nomeDoMes(mes)[0]?.toUpperCase()}${nomeDoMes(mes).slice(1)}: recebido`, {
        action: { label: 'Desfazer', onClick: () => apagarRecebimento(id) },
        duration: 10_000,
      })
    } catch (falha) {
      toast.error(`Não foi anotado. ${mensagemDoErro(falha)}`)
    }
  }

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
    <article
      aria-label={devedor.nome}
      className="flex flex-col gap-5 rounded-3xl border bg-card p-5"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="min-w-0 text-xl font-semibold break-words">{devedor.nome}</h2>
        {atrasadoCentavos > 0 ? (
          <Selo tom="atrasado">Atrasado</Selo>
        ) : proximo ? (
          <Selo tom="pendente">Pendente</Selo>
        ) : (
          devedor.dividas.length > 0 && <Selo tom="recebido">Recebido</Selo>
        )}
        <Button variant="outline" className="ml-auto" onClick={() => setFolha('pessoa')}>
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
          {devedor.dividas.length === 0 ? 'Nenhuma compra anotada.' : 'Tudo recebido.'}
          {adiantadoCentavos > 0 && (
            <>
              {' '}
              Pagou <Dinheiro centavos={adiantadoCentavos} /> a mais.
            </>
          )}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        {proximo && (
          <>
            <Button disabled={receber.isPending} onClick={() => marcarRecebido(proximo)}>
              Marcar como recebido
            </Button>
            <Button variant="outline" onClick={() => setFolha('recebi')}>
              Recebi outro valor
            </Button>
          </>
        )}
        <Button variant={proximo ? 'outline' : 'default'} onClick={() => setFolha('compra')}>
          Anotar compra
        </Button>
      </div>

      {visiveis.length > 1 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">Mês a mês</summary>
          <ul aria-label="Mês a mês" className="flex flex-col">
            {visiveis.map((m) => (
              <li key={m.mes} className="flex min-h-10 items-center gap-3">
                <span className="flex-1 text-sm whitespace-nowrap">{formatarMes(m.mes)}</span>
                <Selo
                  tom={
                    m.faltaCentavos === 0 ? 'recebido' : m.mes < mesAtual ? 'atrasado' : 'pendente'
                  }
                >
                  {m.faltaCentavos === 0 ? 'Recebido' : m.mes < mesAtual ? 'Atrasado' : 'Pendente'}
                </Selo>
                <Dinheiro
                  centavos={m.faltaCentavos || m.totalCentavos}
                  className={m.faltaCentavos === 0 ? 'text-muted-foreground' : undefined}
                />
              </li>
            ))}
          </ul>
        </details>
      )}

      {devedor.dividas.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">
            Compras ({devedor.dividas.length})
          </summary>
          <ul>
            {devedor.dividas.map((divida) => {
              const parcela = parcelaNoMes(divida, mesAtual)
              return (
                <li key={divida.id}>
                  <button
                    type="button"
                    onClick={() => setFolha(divida)}
                    className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center justify-between gap-4 rounded-2xl px-2 text-left hover:bg-muted"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{divida.descricao}</span>
                      <span className="text-sm text-muted-foreground">
                        {[
                          contas.find((c) => c.id === divida.contaId)?.nome,
                          parcela
                            ? `parcela ${parcela.numero} de ${parcela.total}, até ${formatarMes(ultimoMes(divida))}`
                            : formatarMes(divida.primeiroMes),
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </span>
                    </span>
                    <Dinheiro centavos={divida.valorCentavos} />
                  </button>
                </li>
              )
            })}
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
              <li key={r.id} className="flex min-h-12 flex-wrap items-center gap-x-3">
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
          hoje={hoje}
          devedor={devedor}
          pessoas={pessoas}
          contas={contas}
          categorias={categorias}
          atual={folha === 'compra' ? undefined : folha}
          aoFechar={fechar}
        />
      )}
    </article>
  )
}
