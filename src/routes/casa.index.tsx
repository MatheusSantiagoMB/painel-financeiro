import { createFileRoute, Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { Dinheiro } from '@/componentes/Dinheiro'
import { Escolha } from '@/componentes/Escolha'
import { EstadoCarregando, EstadoErro } from '@/componentes/Estados'
import { SeletorMes } from '@/componentes/SeletorMes'
import { Button } from '@/componentes/ui/button'
import { partesDaDespesa, quantoFalta } from '@/dominio/casa'
import { formatarData, formatarMes, mesDaData } from '@/dominio/datas'
import { somarCentavos } from '@/dominio/dinheiro'
import { useCaixinha, useDespesasDoMes, useFaturas } from '@/funcionalidades/casa/api'
import { FolhaDespesa } from '@/funcionalidades/casa/componentes/FolhaDespesa'
import { ListaDespesas } from '@/funcionalidades/casa/componentes/ListaDespesas'
import { useCasa } from '@/funcionalidades/casa/contexto'
import { type Despesa, type Fatura, nomeDoCartao } from '@/funcionalidades/casa/esquema'
import { dataDeHoje } from '@/lib/agora'

export const Route = createFileRoute('/casa/')({
  validateSearch: z.object({
    mes: z
      .string()
      .regex(/^20\d{2}-(0[1-9]|1[0-2])$/)
      .optional()
      .catch(undefined),
    /** Mostra também o que é dos outros. */
    todas: z.literal(true).optional().catch(undefined),
    /** Abre o formulário de despesa nova. */
    nova: z.literal(true).optional().catch(undefined),
  }),
  component: InicioDaCasa,
})

const LINHA =
  '-mx-2 flex min-h-16 items-center gap-3 rounded-lg px-2 py-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring'

function InicioDaCasa() {
  const { eu, pessoas } = useCasa()
  const { mes: escolhido, nova, todas } = Route.useSearch()
  const navegar = Route.useNavigate()
  const hoje = dataDeHoje()
  const mes = escolhido ?? mesDaData(hoje)
  const despesas = useDespesasDoMes(mes)
  const faturas = useFaturas()
  const caixinha = useCaixinha()
  const [aberta, setAberta] = useState<Despesa | null>(null)
  const ativas = pessoas.filter((p) => p.ativa)
  const minhas = (despesas.data ?? []).filter((d) => d.divisao.includes(eu.pessoaId))
  const visiveis = todas ? (despesas.data ?? []) : minhas
  const minhaParte = somarCentavos(minhas.map((d) => partesDaDespesa(d)[eu.pessoaId] ?? 0))
  const mudar = (mudanca: { mes?: string; nova?: true; todas?: true | undefined }) =>
    navegar({ search: (atual) => ({ ...atual, ...mudanca }), replace: true })

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <section aria-label="Despesas da casa" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <SeletorMes mes={mes} aoMudar={(novo) => mudar({ mes: novo })} />
          <BotaoOlho />
        </div>
        {despesas.isError && !despesas.data ? (
          <EstadoErro erro={despesas.error} aoTentar={() => despesas.refetch()} />
        ) : !despesas.data ? (
          <EstadoCarregando oQue="as despesas da casa" />
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-muted-foreground">Sua parte das despesas da casa</p>
                <Dinheiro centavos={minhaParte} className="text-3xl font-semibold tracking-tight" />
              </div>
              <Button onClick={() => mudar({ nova: true })}>Nova despesa da casa</Button>
            </div>
            <Escolha
              legenda="Quais despesas mostrar"
              marcada={todas ? 'todas' : 'minhas'}
              registro={{
                name: 'quais',
                onChange: async (evento) =>
                  mudar({ todas: evento.target.value === 'todas' ? true : undefined }),
              }}
              opcoes={[
                { valor: 'minhas', nome: 'Que eu pago' },
                { valor: 'todas', nome: 'Todas da casa' },
              ]}
            />
            {visiveis.length === 0 ? (
              <p className="max-w-prose py-2 text-muted-foreground">
                {despesas.data.length > 0
                  ? `Nada para você pagar em ${formatarMes(mes)}.`
                  : `Nenhuma despesa da casa em ${formatarMes(mes)}. Lance a internet, o mercado ou outra conta e diga quem paga.`}
              </p>
            ) : (
              <ListaDespesas despesas={visiveis} eu={eu} pessoas={pessoas} aoEscolher={setAberta} />
            )}
          </>
        )}
      </section>

      {(eu.lanca || !faturas.data || faturas.data.length > 0) && (
        <section aria-labelledby="titulo-faturas" className="flex flex-col gap-3 border-t pt-6">
          <h2 id="titulo-faturas" className="text-lg font-semibold">
            Faturas divididas
          </h2>
          {faturas.isPending && <EstadoCarregando oQue="faturas" />}
          {faturas.isError && (
            <EstadoErro erro={faturas.error} aoTentar={() => faturas.refetch()} />
          )}
          {faturas.data?.length === 0 && (
            <p className="max-w-prose text-muted-foreground">
              Nenhuma fatura ainda. Abra o arquivo do banco ou lance as compras à mão, e marque de
              quem é cada uma.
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
          {eu.lanca && faturas.data && (
            <Button asChild className="self-start">
              <Link to="/casa/nova">Nova fatura</Link>
            </Button>
          )}
        </section>
      )}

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
      {(nova || aberta) && (
        <FolhaDespesa
          hoje={hoje}
          eu={eu}
          pessoas={pessoas}
          atual={aberta ?? undefined}
          aoFechar={() => {
            setAberta(null)
            navegar({ search: ({ nova: _fechada, ...atual }) => atual, replace: true })
          }}
        />
      )}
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
