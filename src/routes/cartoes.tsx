import { createFileRoute, Link } from '@tanstack/react-router'
import { FileUp } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { Dinheiro } from '@/componentes/Dinheiro'
import { EstadoCarregando, EstadoErro, EstadoVazio } from '@/componentes/Estados'
import { SeletorMes } from '@/componentes/SeletorMes'
import { Button } from '@/componentes/ui/button'
import { diasDoCartao, type ResumoDaFatura, resumirFatura } from '@/dominio/cartao'
import { formatarData, formatarMes } from '@/dominio/datas'
import { parcelasNoMes } from '@/dominio/devedores'
import { somarCentavos } from '@/dominio/dinheiro'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useCategorias, useContas } from '@/funcionalidades/cadastros/api'
import { useDevedores } from '@/funcionalidades/devedores/api'
import { useFatura } from '@/funcionalidades/lancamentos/api'
import { FolhaLancamento } from '@/funcionalidades/lancamentos/componentes/FolhaLancamento'
import { ListaLancamentos } from '@/funcionalidades/lancamentos/componentes/ListaLancamentos'
import type { Lancamento } from '@/funcionalidades/lancamentos/esquema'
import { Barra } from '@/funcionalidades/plano/componentes/Barra'
import { dataDeHoje } from '@/lib/agora'
import { type CartaoEmUso, useCartoes } from './-cartoes'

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
                    {conta.nome}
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

const SITUACOES: Record<ResumoDaFatura['situacao'], (fatura: ResumoDaFatura) => string> = {
  aberta: (f) => `Aberta. Fecha em ${formatarData(f.fecha)} e vence em ${formatarData(f.vence)}.`,
  fechada: (f) => `Fechada. Vence em ${formatarData(f.vence)}.`,
  vencida: (f) => `Venceu em ${formatarData(f.vence)}.`,
  paga: () => 'Paga.',
  vazia: () => 'Nenhuma compra nesta fatura.',
}

function Fatura({ uid, cartao, mes }: { uid: string; cartao: CartaoEmUso; mes: string }) {
  const { conta, limiteCentavos, usadoCentavos } = cartao
  const navegar = Route.useNavigate()
  const hoje = dataDeHoje()
  const contas = useContas(uid).data ?? []
  const categorias = useCategorias(uid).data ?? []
  const consulta = useFatura(uid, conta.id, mes)
  const devedores = useDevedores(uid).data ?? []
  const [grupo, setGrupo] = useState<Lancamento[] | null>(null)
  const [pagando, setPagando] = useState(false)
  const dias = diasDoCartao(conta)
  const lancamentos = consulta.data ?? []
  const fatura = dias && consulta.data ? resumirFatura(lancamentos, mes, dias, hoje) : undefined
  const compras = lancamentos.filter((l) => l.tipo !== 'transferencia')
  const pagamentos = lancamentos.filter((l) => l.tipo === 'transferencia')
  const deOutros = devedores
    .map(({ id, nome, dividas }) => ({
      id,
      nome,
      centavos: parcelasNoMes(
        dividas.filter((d) => d.contaId === conta.id),
        mes,
      ),
    }))
    .filter((d) => d.centavos > 0)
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
          <section aria-label={`Fatura de ${formatarMes(mes)}`} className="flex flex-col gap-3">
            <div>
              <p className="text-muted-foreground">
                {deOutros.length > 0 ? 'Sua parte da fatura' : 'Total da fatura'}
              </p>
              <Dinheiro
                centavos={fatura.totalCentavos}
                className="text-4xl font-semibold tracking-tight"
              />
              {deOutros.length > 0 && (
                <p className="mt-1 max-w-prose text-muted-foreground">
                  {deOutros.map((d) => (
                    <span key={d.id}>
                      {d.nome}: <Dinheiro centavos={d.centavos} />.{' '}
                    </span>
                  ))}
                  No banco, a fatura é de{' '}
                  <Dinheiro
                    centavos={fatura.totalCentavos + somarCentavos(deOutros.map((d) => d.centavos))}
                    className="font-semibold"
                  />
                  .
                </p>
              )}
            </div>
            <p
              className={
                fatura.situacao === 'vencida' ? 'font-semibold text-destructive' : undefined
              }
            >
              {SITUACOES[fatura.situacao](fatura)}
              {fatura.pagoCentavos > 0 && fatura.faltaCentavos > 0 && (
                <>
                  {' '}
                  Falta pagar <Dinheiro centavos={fatura.faltaCentavos} />.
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

          {compras.length > 0 && (
            <ListaLancamentos
              lancamentos={compras}
              todos={compras}
              contas={contas}
              categorias={categorias}
              hoje={hoje}
              aoEscolher={(lancamento) => setGrupo([lancamento])}
            />
          )}
        </>
      )}

      {grupo && (
        <FolhaLancamento
          uid={uid}
          hoje={hoje}
          contas={contas}
          categorias={categorias}
          grupo={grupo}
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
          aoFechar={() => setPagando(false)}
        />
      )}
    </>
  )
}
