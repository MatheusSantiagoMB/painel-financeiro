import { createFileRoute, Link, type LinkProps } from '@tanstack/react-router'
import { ChevronRight, CreditCard } from 'lucide-react'
import type { ReactNode } from 'react'
import { z } from 'zod'
import { Barra } from '@/componentes/Barra'
import { BotaoConfiguracoes } from '@/componentes/BotaoConfiguracoes'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { Dinheiro } from '@/componentes/Dinheiro'
import { EstadoCarregando, EstadoErro } from '@/componentes/Estados'
import { IconeCategoria } from '@/componentes/IconeCategoria'
import { ListaDeAvisos } from '@/componentes/ListaDeAvisos'
import { SeletorMes } from '@/componentes/SeletorMes'
import { Button } from '@/componentes/ui/button'
import { montarAvisos } from '@/dominio/avisos'
import type { ResumoDaFatura } from '@/dominio/cartao'
import { formatarDia, mesDaData, nomeDoMes } from '@/dominio/datas'
import { faltaAteOMes, resumoDoDevedor } from '@/dominio/devedores'
import { andamentoDaMeta, proximosFixos } from '@/dominio/plano'
import type { GastoPorCategoria, ResumoDoMes } from '@/dominio/resumoDoMes'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { tituloDoPainel } from '@/funcionalidades/acesso/esquema'
import { useContas } from '@/funcionalidades/cadastros/api'
import type { Categoria as TipoCategoria } from '@/funcionalidades/cadastros/esquema'
import { dataDeHoje } from '@/lib/agora'
import { nomeCurto, useCartoes } from './-cartoes'
import { usePatrimonio } from './-patrimonio'
import { type CartaoNoMes, useResumoDoMes } from './-resumo'

export const Route = createFileRoute('/')({
  validateSearch: z.object({
    mes: z
      .string()
      .regex(/^20\d{2}-(0[1-9]|1[0-2])$/)
      .optional()
      .catch(undefined),
  }),
  component: Inicio,
})

function Inicio() {
  const usuario = useUsuario()
  const { uid } = usuario
  const { mes: escolhido } = Route.useSearch()
  const navegar = Route.useNavigate()
  const hoje = dataDeHoje()
  const contas = useContas(uid).data ?? []
  const { dados, falhas } = useResumoDoMes(uid, escolhido, hoje)
  const emUso = useCartoes(uid, contas, hoje)
  // Tira a foto do mês, que a tela de Patrimônio compara.
  usePatrimonio(uid, contas, hoje)

  const consultas = [...falhas, ...emUso.falhas]
  const avisos = montarAvisos({
    hoje,
    mesAtual: mesDaData(hoje),
    cartoes: (emUso.dados ?? []).map((c) => ({ ...c, nome: nomeCurto(c.conta.nome) })),
    devedores: (dados?.devedores ?? []).map((d) => ({
      nome: d.nome,
      resumo: resumoDoDevedor(d.dividas, d.recebimentos, mesDaData(hoje)),
    })),
    vencendo: proximosFixos(dados?.fixos ?? [], hoje, 3).map((p) => p.fixo),
  })

  return (
    <div className="flex flex-col gap-6">
      <h1 className="-mb-3 text-xl font-semibold tracking-tight">{tituloDoPainel(usuario)}</h1>
      <div className="flex items-center justify-between">
        {dados && (
          <SeletorMes
            mes={dados.mes}
            aoMudar={(mes) => navegar({ search: { mes }, replace: true })}
          />
        )}
        <div className="-mr-3 ml-auto flex">
          <BotaoOlho />
          <BotaoConfiguracoes />
        </div>
      </div>

      {/* Uma leitura que falhou não pode passar por "nada a mostrar". */}
      {consultas[0] && (
        <EstadoErro
          erro={consultas[0].error}
          aoTentar={() => {
            for (const consulta of consultas) consulta.refetch()
          }}
        />
      )}
      {!dados ? (
        !consultas[0] && <EstadoCarregando oQue="o mês" />
      ) : (
        <>
          <Disponivel mes={dados.mes} resumo={dados.resumo} />
          <ListaDeAvisos avisos={avisos} />
          <Cartoes mes={dados.mes} cartoes={dados.cartoes} />
          <div className="grid gap-6 md:grid-cols-2">
            <Despesas mes={dados.mes} resumo={dados.resumo} />
            <div className="flex flex-col gap-6">
              <AReceber mes={dados.mes} devedores={dados.devedores} />
              <Reserva reserva={dados.reserva} mes={mesDaData(hoje)} />
            </div>
          </div>
          {dados.gastos.length > 0 && (
            <OndeMaisGasto mes={dados.mes} gastos={dados.gastos} categorias={dados.categorias} />
          )}
        </>
      )}
    </div>
  )
}

/** O salário, quanto dele já tem destino e quanto sobra: a resposta que a pessoa vem buscar. */
function Disponivel({ mes, resumo }: { mes: string; resumo: ResumoDoMes }) {
  const { salarioCentavos, outrasEntradasCentavos, comprometidoCentavos, guardadoCentavos } = resumo
  const { disponivelCentavos, percentual } = resumo
  const passou = disponivelCentavos < 0
  return (
    <section
      aria-label="Resumo do mês"
      className="flex flex-col gap-5 rounded-3xl bg-destaque p-5 text-destaque-foreground md:p-7"
    >
      <div className="flex items-center justify-between gap-4">
        <span className="text-destaque-apoio">Salário mensal</span>
        {salarioCentavos > 0 ? (
          <Dinheiro centavos={salarioCentavos} className="text-xl font-semibold text-inherit" />
        ) : (
          <Button asChild>
            <Link to="/fixas" search={{ salario: true }}>
              Cadastrar salário
            </Link>
          </Button>
        )}
      </div>
      {percentual === null ? (
        <p className="text-destaque-apoio">
          Com o salário cadastrado, você vê aqui quanto ainda pode gastar em {nomeDoMes(mes)}.
          Comprometido até agora:{' '}
          <Dinheiro centavos={comprometidoCentavos} className="font-semibold text-inherit" />.
        </p>
      ) : (
        <>
          <div>
            <p className="text-destaque-apoio">
              {passou ? 'Passou do que entra em' : 'Disponível para gastar em'} {nomeDoMes(mes)}
            </p>
            <Dinheiro
              centavos={Math.abs(disponivelCentavos)}
              className="text-4xl font-semibold tracking-tight text-inherit md:text-5xl"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Barra rotulo="Comprometido do mês" percentual={percentual} noDestaque />
            <p className="text-destaque-apoio">
              <Dinheiro centavos={comprometidoCentavos} className="font-semibold text-white" /> já
              comprometidos, {percentual}% do que entra.
              {guardadoCentavos > 0 && (
                <>
                  {' '}
                  Inclui <Dinheiro centavos={guardadoCentavos} className="text-inherit" /> para a
                  reserva.
                </>
              )}
              {outrasEntradasCentavos > 0 && (
                <>
                  {' '}
                  Além do salário, entraram{' '}
                  <Dinheiro centavos={outrasEntradasCentavos} className="text-inherit" />.
                </>
              )}
            </p>
          </div>
        </>
      )}
    </section>
  )
}

const SITUACOES: Record<ResumoDaFatura['situacao'], string> = {
  aberta: 'aberta',
  fechada: 'fechada',
  vencida: 'vencida',
  paga: 'paga',
  vazia: 'sem compras',
}

function Cartoes({ mes, cartoes }: { mes: string; cartoes: CartaoNoMes[] }) {
  return (
    <section aria-labelledby="cartoes" className="flex flex-col gap-3">
      <h2 id="cartoes" className="text-lg font-semibold">
        Faturas de {nomeDoMes(mes)}
      </h2>
      {cartoes.length === 0 ? (
        <Bloco para="/contas">
          <CreditCard aria-hidden="true" className="size-6 text-muted-foreground" />
          <span className="flex-1">Cadastre seus cartões para acompanhar as faturas</span>
        </Bloco>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {cartoes.map(({ conta, fatura, totalCentavos, minhasCentavos, deOutros }) => (
            <li key={conta.id}>
              <Link
                to="/cartoes"
                search={{ cartao: conta.id, mes }}
                className="flex h-full flex-col gap-1 rounded-3xl bg-card p-5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
              >
                <span className="flex items-center gap-2 font-semibold">
                  <CreditCard aria-hidden="true" className="size-5 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">{nomeCurto(conta.nome)}</span>
                  <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
                </span>
                <Dinheiro centavos={totalCentavos} className="text-2xl font-semibold" />
                <span className="text-sm text-muted-foreground">
                  Vence em {formatarDia(fatura.vence)}, {SITUACOES[fatura.situacao]}
                </span>
                {deOutros.length > 0 && (
                  <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <span>
                      Minha parte <Dinheiro centavos={minhasCentavos} className="font-semibold" />
                    </span>
                    {deOutros.map((p) => (
                      <span key={p.id} className="text-terceiro">
                        {p.nome} <Dinheiro centavos={p.centavos} className="font-semibold" />
                      </span>
                    ))}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Despesas({ mes, resumo }: { mes: string; resumo: ResumoDoMes }) {
  return (
    <section aria-labelledby="despesas" className="flex flex-col rounded-3xl bg-card p-5">
      <h2 id="despesas" className="text-lg font-semibold">
        Minhas despesas de {nomeDoMes(mes)}
      </h2>
      <Dinheiro
        centavos={resumo.despesasCentavos}
        className="text-3xl font-semibold tracking-tight"
      />
      <p className="mb-2 text-sm text-muted-foreground">Com a minha parte das faturas</p>
      <Linha para="/fixas" nome="Fixas" centavos={resumo.fixasCentavos} />
      <Linha para="/fixas" nome="Parceladas" centavos={resumo.parceladasCentavos} />
      <Linha para="/lancamentos" mes={mes} nome="Variáveis" centavos={resumo.variaveisCentavos} />
      <Linha para="/casa" mes={mes} nome="Da casa" centavos={resumo.daCasaCentavos} />
    </section>
  )
}

function Linha(props: { para: LinkProps['to']; mes?: string; nome: string; centavos: number }) {
  return (
    <Link
      to={props.para}
      {...(props.mes && { search: { mes: props.mes } as never })}
      className="-mx-2 flex min-h-12 items-center gap-3 rounded-2xl px-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
    >
      <span className="flex-1">{props.nome}</span>
      <Dinheiro centavos={props.centavos} className="font-semibold" />
      <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
    </Link>
  )
}

interface PropsOndeMaisGasto {
  mes: string
  gastos: GastoPorCategoria[]
  categorias: TipoCategoria[]
}

/** As maiores categorias à vista; o resto e o que há dentro de cada uma abrem com um toque. */
function OndeMaisGasto({ mes, gastos, categorias }: PropsOndeMaisGasto) {
  const lista = (quais: GastoPorCategoria[]) => (
    <ul>
      {quais.map((gasto) => (
        <li key={gasto.categoriaId ?? 'sem'}>
          <Categoria gasto={gasto} categoria={categorias.find((c) => c.id === gasto.categoriaId)} />
        </li>
      ))}
    </ul>
  )
  const outras = gastos.slice(5)
  return (
    <section aria-labelledby="onde" className="rounded-3xl bg-card p-5">
      <h2 id="onde" className="text-lg font-semibold">
        Onde você mais gasta em {nomeDoMes(mes)}
      </h2>
      <p className="mb-2 text-sm text-muted-foreground">
        Toque em uma linha para ver o que tem nela
      </p>
      {lista(gastos.slice(0, 5))}
      {outras.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">
            Ver as outras ({outras.length})
          </summary>
          {lista(outras)}
        </details>
      )}
    </section>
  )
}

function Categoria(props: { gasto: GastoPorCategoria; categoria: TipoCategoria | undefined }) {
  const { gasto, categoria } = props
  return (
    <details>
      <summary className="-mx-2 flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-2xl px-2 py-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <IconeCategoria icone={categoria?.icone ?? 'etiqueta'} cor={categoria?.cor ?? 'cinza'} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-3">
            <span className="min-w-0 flex-1 truncate font-medium">
              {categoria?.nome ?? 'Sem categoria'}
            </span>
            <span className="text-sm text-muted-foreground">{gasto.percentual}%</span>
            <Dinheiro centavos={gasto.centavos} className="font-semibold" />
          </span>
          <span
            aria-hidden="true"
            className="mt-1 block h-2 rounded-r-sm bg-ring"
            style={{ width: `${gasto.percentual}%` }}
          />
        </span>
      </summary>
      <ul className="mb-3 pl-13">
        {gasto.itens.map((item) => (
          <li key={item.descricao} className="flex items-baseline gap-3 py-1.5">
            <span className="min-w-0 flex-1 break-words">
              {item.descricao || 'Sem descrição'}
              {item.vezes > 1 && (
                <span className="text-sm text-muted-foreground"> {item.vezes} vezes</span>
              )}
            </span>
            <Dinheiro centavos={item.centavos} />
          </li>
        ))}
      </ul>
    </details>
  )
}

interface PropsAReceber {
  mes: string
  devedores: {
    id: string
    nome: string
    dividas: { valorCentavos: number; primeiroMes: string; vezes: number }[]
    recebimentos: { valorCentavos: number }[]
  }[]
}

function AReceber({ mes, devedores }: PropsAReceber) {
  const pessoas = devedores
    .map((d) => ({ ...d, falta: faltaAteOMes(d.dividas, d.recebimentos, mes) }))
    .filter((d) => d.falta > 0)
  return (
    <Bloco para="/receber">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">A receber até {nomeDoMes(mes)}</span>
        {pessoas.length === 0 && (
          <span className="text-sm text-muted-foreground">Ninguém te deve nada</span>
        )}
        {pessoas.map((p) => (
          <span key={p.id} className="mt-1 flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-terceiro">{p.nome}</span>
            <Dinheiro centavos={p.falta} className="text-xl font-semibold" />
          </span>
        ))}
      </span>
    </Bloco>
  )
}

function Reserva({ mes, reserva }: { mes: string; reserva: ReservaNoInicio | undefined }) {
  const andamento = reserva && andamentoDaMeta(reserva.meta, reserva.guardadoCentavos, mes)
  return (
    <Bloco para="/reserva">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Reserva de emergência</span>
        {reserva && andamento ? (
          <>
            <Dinheiro centavos={reserva.guardadoCentavos} className="text-xl font-semibold" />
            <span className="mt-2 mb-1.5 block">
              <Barra rotulo="Andamento da reserva" percentual={andamento.percentual} />
            </span>
            <span className="text-sm text-muted-foreground">
              {andamento.percentual}% da meta de <Dinheiro centavos={reserva.meta.alvoCentavos} />
            </span>
          </>
        ) : (
          <span className="text-sm text-muted-foreground">Defina uma meta e comece a guardar</span>
        )}
      </span>
    </Bloco>
  )
}

interface ReservaNoInicio {
  meta: { alvoCentavos: number; prazo: string | null }
  guardadoCentavos: number
}

function Bloco({ para, children }: { para: LinkProps['to']; children: ReactNode }) {
  return (
    <Link
      to={para}
      className="flex min-h-20 items-center gap-3 rounded-3xl bg-card p-5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
    >
      {children}
      <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  )
}
