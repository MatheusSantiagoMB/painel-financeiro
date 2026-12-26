import { createFileRoute, Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { BotaoConfiguracoes } from '@/componentes/BotaoConfiguracoes'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { Dinheiro } from '@/componentes/Dinheiro'
import { EstadoCarregando, EstadoErro } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { quantoFalta } from '@/dominio/casa'
import { formatarData, formatarMes } from '@/dominio/datas'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useCategorias, useContas } from '@/funcionalidades/cadastros/api'
import { useCaixinha, useDestino, useFaturas, useLevarAoPainel } from '@/funcionalidades/casa/api'
import { DestinoNoPainel } from '@/funcionalidades/casa/componentes/DestinoNoPainel'
import { useCasa } from '@/funcionalidades/casa/contexto'
import { type Fatura, nomeDoCartao } from '@/funcionalidades/casa/esquema'
import { dataDeHoje } from '@/lib/agora'

export const Route = createFileRoute('/casa/')({ component: InicioDaCasa })

const LINHA =
  '-mx-2 flex min-h-16 items-center gap-3 rounded-lg px-2 py-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring'

function InicioDaCasa() {
  const { uid } = useUsuario()
  const { eu, pessoas } = useCasa()
  const faturas = useFaturas()
  const caixinha = useCaixinha()
  const destino = useDestino(uid)
  const contas = (useContas(uid).data ?? []).filter((c) => !c.arquivada && c.tipo !== 'cartao')
  const categorias = (useCategorias(uid).data ?? []).filter(
    (c) => c.tipo === 'saida' && !c.arquivada,
  )
  const noPainel = useLevarAoPainel({
    uid,
    hoje: dataDeHoje(),
    pessoaId: eu.pessoaId,
    faturas: faturas.data,
    destino: destino.data,
  })
  const ativas = pessoas.filter((p) => p.ativa)

  return (
    <div className="flex max-w-2xl flex-col gap-10">
      <div className="flex items-start justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Casa</h1>
        {/* Quem usa só a casa não passa pelo Início, onde fica a outra engrenagem. */}
        <div className="flex">
          <BotaoOlho />
          <BotaoConfiguracoes />
        </div>
      </div>

      <section aria-labelledby="titulo-faturas" className="-mt-4 flex flex-col gap-3">
        <h2 id="titulo-faturas" className="text-lg font-semibold">
          Faturas divididas
        </h2>
        {faturas.isPending && <EstadoCarregando oQue="faturas" />}
        {faturas.isError && <EstadoErro erro={faturas.error} aoTentar={() => faturas.refetch()} />}
        {faturas.data?.length === 0 && (
          <p className="max-w-prose text-muted-foreground">
            {eu.lanca
              ? 'Nenhuma fatura ainda. Abra o arquivo do banco ou lance as compras à mão, e marque de quem é cada uma.'
              : 'Nenhuma fatura ainda. Ela aparece aqui quando for lançada por quem cuida das faturas.'}
          </p>
        )}
        {faturas.data && faturas.data.length > 0 && (
          <ul>
            {faturas.data.map((fatura) => (
              <li key={fatura.id}>
                <Link
                  to="/casa/fatura/$faturaId"
                  params={{ faturaId: fatura.id }}
                  className={LINHA}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      {nomeDoCartao(fatura.cartao)}, {formatarMes(fatura.mes)}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      Vence em {formatarData(fatura.vencimento)}
                    </span>
                  </span>
                  <MinhaSituacao fatura={fatura} euId={eu.pessoaId} />
                  <ChevronRight aria-hidden="true" className="size-5 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {eu.lanca
          ? faturas.data && (
              <Button asChild className="self-start">
                <Link to="/casa/nova">Nova fatura</Link>
              </Button>
            )
          : !ativas.some((p) => p.lanca) && (
              <p className="max-w-prose text-muted-foreground">
                Ninguém da casa lança as faturas ainda. Em Pessoas da casa, marque quem cuida disso.
              </p>
            )}
      </section>

      <section aria-labelledby="titulo-caixinha" className="flex flex-col gap-1">
        <h2 id="titulo-caixinha" className="text-lg font-semibold">
          Caixinha da casa
        </h2>
        {caixinha.isError ? (
          <EstadoErro erro={caixinha.error} aoTentar={() => caixinha.refetch()} />
        ) : (
          <Link to="/casa/caixinha" className={LINHA}>
            <span className="min-w-0 flex-1 text-muted-foreground">
              Para consertos e imprevistos
            </span>
            {caixinha.data ? (
              <Dinheiro centavos={caixinha.data.saldoCentavos} className="text-lg font-semibold" />
            ) : (
              <span className="text-muted-foreground">Somando…</span>
            )}
            <ChevronRight aria-hidden="true" className="size-5 text-muted-foreground" />
          </Link>
        )}
      </section>

      {destino.isError && <EstadoErro erro={destino.error} aoTentar={() => destino.refetch()} />}
      {destino.data !== undefined && (
        <DestinoNoPainel
          uid={uid}
          destino={destino.data}
          contas={contas}
          categorias={categorias}
          falha={noPainel.error}
          aoTentar={() => noPainel.refetch()}
        />
      )}

      <section aria-labelledby="titulo-pessoas" className="flex flex-col items-start gap-3">
        <h2 id="titulo-pessoas" className="text-lg font-semibold">
          Pessoas da casa
        </h2>
        <p className="text-muted-foreground">
          {ativas.length === 1 && eu.administra
            ? 'Por enquanto, só você. Convide quem mora com você.'
            : ativas.map((p) => p.nome).join(', ')}
        </p>
        <Button asChild variant="outline">
          <Link to="/casa/pessoas">{eu.administra ? 'Convidar ou editar' : 'Ver pessoas'}</Link>
        </Button>
      </section>
    </div>
  )
}

function MinhaSituacao({ fatura, euId }: { fatura: Fatura; euId: string }) {
  if (fatura.situacao === 'aberta' || !fatura.partes) {
    return <span className="text-sm text-muted-foreground">Em divisão</span>
  }
  const falta = quantoFalta(euId, fatura)
  return (
    <span className="text-right">
      <Dinheiro centavos={fatura.partes[euId] ?? 0} className="block font-semibold" />
      <span className="text-sm text-muted-foreground">
        {euId === fatura.quemPagaId
          ? 'sua parte'
          : falta > 0
            ? 'sua parte, a pagar'
            : falta < 0
              ? 'sua parte, pagou a mais'
              : 'sua parte, acertada'}
      </span>
    </span>
  )
}
