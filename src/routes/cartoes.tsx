import { createFileRoute, Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { FileUp } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { Barra } from '@/componentes/Barra'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { Dinheiro } from '@/componentes/Dinheiro'
import { EstadoCarregando, EstadoErro, EstadoVazio } from '@/componentes/Estados'
import { Expansivel } from '@/componentes/Expansivel'
import { SeletorMes } from '@/componentes/SeletorMes'
import { Button } from '@/componentes/ui/button'
import { diasDoCartao, type ResumoDaFatura, resumirFatura } from '@/dominio/cartao'
import { formatarData, formatarMes } from '@/dominio/datas'
import { separarFatura } from '@/dominio/devedores'
import { separarPorTipo } from '@/dominio/resumoDoMes'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useCategorias, useContas } from '@/funcionalidades/cadastros/api'
import { useDevedores } from '@/funcionalidades/devedores/api'
import { FolhaDivida } from '@/funcionalidades/devedores/componentes/FolhaDivida'
import { ListaDaFatura } from '@/funcionalidades/devedores/componentes/ListaDaFatura'
import type { Divida } from '@/funcionalidades/devedores/esquema'
import { useFatura } from '@/funcionalidades/lancamentos/api'
import { FolhaLancamento } from '@/funcionalidades/lancamentos/componentes/FolhaLancamento'
import { ListaLancamentos } from '@/funcionalidades/lancamentos/componentes/ListaLancamentos'
import type { Lancamento } from '@/funcionalidades/lancamentos/esquema'
import { useFixos } from '@/funcionalidades/plano/api'
import { dataDeHoje } from '@/lib/agora'
import { type CartaoEmUso, nomeCurto, useCartoes } from './-cartoes'
import { useDono } from './-dono'

export const Route = createFileRoute('/cartoes')({
  validateSearch: z.object({
    cartao: z.string().optional().catch(undefined),
    mes: z
      .string()
      .regex(/^20\d{2}-(0[1-9]|1[0-2])$/)
      .optional()
      .catch(undefined),
  }),
  component: Cartoes,
})

function Cartoes() {
  const { uid } = useUsuario()
  const { cartao: escolhido, mes } = Route.useSearch()
  const contas = useContas(uid).data ?? []
  const { dados, falhas } = useCartoes(uid, contas, dataDeHoje())
  const atual = dados?.find((c) => c.conta.id === escolhido) ?? dados?.[0]

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Cartões</h1>
        <BotaoOlho />
      </div>
      {falhas[0] && !dados ? (
        <EstadoErro
          erro={falhas[0].error}
          aoTentar={() => {
            for (const falha of falhas) falha.refetch()
          }}
        />
      ) : !dados ? (
        <EstadoCarregando oQue="os cartões" />
      ) : !atual ? (
        <EstadoVazio
          acao={
            <Button asChild>
              <Link to="/contas">Cadastrar um cartão</Link>
            </Button>
          }
        >
          Com o cartão cadastrado, cada compra cai na fatura certa e você vê quanto falta pagar.
        </EstadoVazio>
      ) : (
        <>
          {dados.length > 1 && (
            <nav aria-label="Escolher cartão" className="flex flex-wrap gap-2">
              {dados.map(({ conta }) => (
                <Button
                  key={conta.id}
                  asChild
                  variant={conta.id === atual.conta.id ? 'default' : 'outline'}
                >
                  <Link
                    to="/cartoes"
                    search={{ cartao: conta.id }}
                    aria-current={conta.id === atual.conta.id ? 'page' : undefined}
                  >
                    {nomeCurto(conta.nome)}
                  </Link>
                </Button>
              ))}
            </nav>
          )}
          <Fatura key={atual.conta.id} uid={uid} cartao={atual} mes={mes ?? atual.fatura.mes} />
        </>
      )}
    </div>
  )
}

const TIPOS = {
  fixas: 'Fixas',
  parceladas: 'Parceladas',
  variaveis: 'Variáveis',
  casa: 'Da casa',
}

const SITUACOES: Record<ResumoDaFatura['situacao'], (fatura: ResumoDaFatura) => string> = {
  aberta: (f) => `Aberta. Fecha em ${formatarData(f.fecha)} e vence em ${formatarData(f.vence)}.`,
  fechada: (f) => `Fechada. Vence em ${formatarData(f.vence)}.`,
  vencida: (f) => `Venceu em ${formatarData(f.vence)}.`,
  paga: () => 'Paga.',
  vazia: () => 'Nenhuma compra sua nesta fatura.',
}

function Fatura({ uid, cartao, mes }: { uid: string; cartao: CartaoEmUso; mes: string }) {
  const { conta, limiteCentavos, usadoCentavos } = cartao
  const navegar = Route.useNavigate()
  const hoje = dataDeHoje()
  const contas = useContas(uid).data ?? []
  const categorias = useCategorias(uid).data ?? []
  const consulta = useFatura(uid, conta.id, mes)
  const devedores = useDevedores(uid)
  const fixos = useFixos(uid)
  const dono = useDono(uid)
  const [deOutra, setDeOutra] = useState<{
    pessoa: { id: string; nome: string }
    compra: Divida
  } | null>(null)
  const [grupo, setGrupo] = useState<Lancamento[] | null>(null)
  const [pagando, setPagando] = useState(false)
  const dias = diasDoCartao(conta)
  const lancamentos = consulta.data ?? []
  const fatura = dias && consulta.data ? resumirFatura(lancamentos, mes, dias, hoje) : undefined
  const compras = lancamentos.filter((l) => l.tipo !== 'transferencia')
  const pagamentos = lancamentos.filter((l) => l.tipo === 'transferencia')
  const { deOutros, minhasCentavos, totalCentavos } = separarFatura(
    fatura?.totalCentavos ?? 0,
    devedores.data ?? [],
    conta.id,
    mes,
  )
  const usado = limiteCentavos ? Math.floor((usadoCentavos * 100) / limiteCentavos) : 0

  return (
    <>
      <SeletorMes
        mes={mes}
        aoMudar={(novo) => navegar({ search: { cartao: conta.id, mes: novo }, replace: true })}
      />
      {consulta.isError && !fatura && (
        <EstadoErro erro={consulta.error} aoTentar={() => consulta.refetch()} />
      )}
      {consulta.isPending && <EstadoCarregando oQue="a fatura" />}
      {fatura && (
        <>
          <section
            aria-label={`Fatura de ${formatarMes(mes)}`}
            className="flex flex-col gap-4 rounded-3xl border bg-card p-5"
          >
            <div>
              <p className="text-muted-foreground">Total da fatura</p>
              <Dinheiro
                centavos={totalCentavos}
                className="text-4xl font-semibold tracking-tight"
              />
            </div>
            {deOutros.length > 0 && (
              <dl className="grid gap-2 sm:grid-cols-2">
                <Parte nome="Minhas despesas" centavos={minhasCentavos} />
                {deOutros.map((p) => (
                  <Parte key={p.id} nome={`Despesas de ${p.nome}`} centavos={p.centavos} terceiro />
                ))}
              </dl>
            )}
            <p
              className={
                fatura.situacao === 'vencida' ? 'font-semibold text-destructive' : undefined
              }
            >
              {SITUACOES[fatura.situacao](fatura)}
              {fatura.pagoCentavos > 0 && fatura.faltaCentavos > 0 && (
                <>
                  {' '}
                  Falta pagar <Dinheiro centavos={fatura.faltaCentavos} />
                  {deOutros.length > 0 && ' da sua parte'}.
                </>
              )}
            </p>
            <div className="flex flex-wrap gap-3">
              {fatura.faltaCentavos > 0 && (
                <Button onClick={() => setPagando(true)}>Registrar pagamento</Button>
              )}
              <Button asChild variant="outline">
                <Link to="/importar" search={{ conta: conta.id }}>
                  <FileUp aria-hidden="true" className="size-5" />
                  Trazer do banco
                </Link>
              </Button>
            </div>
          </section>

          {limiteCentavos !== null && (
            <section aria-label="Limite" className="flex flex-col gap-2">
              <Barra rotulo="Limite usado" percentual={usado} alerta={usado >= 80} />
              <p className="text-muted-foreground">
                <Dinheiro centavos={usadoCentavos} className="text-foreground" /> usados de{' '}
                <Dinheiro centavos={limiteCentavos} className="text-foreground" />, com as parcelas
                que ainda vêm.
              </p>
            </section>
          )}

          {pagamentos.length > 0 && (
            <section aria-labelledby="pagamentos">
              <h2 id="pagamentos" className="text-lg font-semibold">
                Pagamentos
              </h2>
              <ul>
                {pagamentos.map((p) => (
                  <li key={p.id} className="flex min-h-11 items-center justify-between gap-4">
                    <Link to="/lancamentos" search={{ mes: p.mes }} className="underline">
                      {formatarData(p.data)}
                    </Link>
                    <Dinheiro centavos={p.valorCentavos} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {devedores.isError && !devedores.data && (
            <EstadoErro erro={devedores.error} aoTentar={() => devedores.refetch()} />
          )}
          {fixos.isError && !fixos.data && (
            <EstadoErro erro={fixos.error} aoTentar={() => fixos.refetch()} />
          )}
          {fixos.data &&
            separarPorTipo(compras, fixos.data).map(({ tipo, compras: doTipo, centavos }) => (
              <Expansivel key={tipo} id={tipo} titulo={TIPOS[tipo]} centavos={centavos}>
                <ListaLancamentos
                  lancamentos={doTipo}
                  todos={doTipo}
                  contas={contas}
                  categorias={categorias}
                  hoje={hoje}
                  aoEscolher={(lancamento) => setGrupo([lancamento])}
                />
              </Expansivel>
            ))}
          {deOutros.map(({ id, nome, compras: dela, centavos }) => (
            <Expansivel
              key={id}
              id={`de-${id}`}
              titulo={`De ${nome}`}
              centavos={centavos}
              apoio="não conta nos seus gastos"
            >
              <ListaDaFatura
                mes={mes}
                compras={dela}
                aoEscolher={(compra) => setDeOutra({ pessoa: { id, nome }, compra })}
              />
              <Link to="/receber" className="flex min-h-11 items-center text-sm underline">
                Ver em A receber
              </Link>
            </Expansivel>
          ))}
        </>
      )}

      {grupo && (
        <FolhaLancamento
          uid={uid}
          hoje={hoje}
          contas={contas}
          categorias={categorias}
          grupo={grupo}
          dono={dono}
          aoFechar={() => setGrupo(null)}
        />
      )}
      {pagando && fatura && (
        <FolhaLancamento
          uid={uid}
          hoje={hoje}
          contas={contas}
          categorias={categorias}
          pagamento={{
            contaId: conta.id,
            faturaMes: mes,
            valorCentavos: fatura.faltaCentavos,
          }}
          dono={dono}
          aoFechar={() => setPagando(false)}
        />
      )}
      {deOutra && (
        <FolhaDivida
          uid={uid}
          hoje={hoje}
          devedor={deOutra.pessoa}
          pessoas={dono.pessoas}
          contas={contas}
          categorias={categorias}
          atual={deOutra.compra}
          aoFechar={() => setDeOutra(null)}
        />
      )}
    </>
  )
}

/** Quanto da fatura é de cada um. A cor separa o que não é meu. */
function Parte(props: { nome: string; centavos: number; terceiro?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-2xl px-4 py-3',
        props.terceiro ? 'bg-terceiro-fundo text-terceiro' : 'bg-muted',
      )}
    >
      <dt className="text-sm">{props.nome}</dt>
      <dd className="text-xl font-semibold">
        <Dinheiro centavos={props.centavos} />
      </dd>
    </div>
  )
}
