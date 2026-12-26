import { createFileRoute, Link, type LinkProps } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { BotaoConfiguracoes } from '@/componentes/BotaoConfiguracoes'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { Dinheiro } from '@/componentes/Dinheiro'
import { EstadoCarregando, EstadoErro } from '@/componentes/Estados'
import { ListaDeAvisos } from '@/componentes/ListaDeAvisos'
import { Button } from '@/componentes/ui/button'
import { type APagar, contasAPagar } from '@/dominio/aPagar'
import { montarAvisos } from '@/dominio/avisos'
import { formatarDia, formatarMes, mesDaData, nomeDoMes } from '@/dominio/datas'
import { resumoDoDevedor } from '@/dominio/devedores'
import { calcularTotais, separarPrevistos } from '@/dominio/lancamentos'
import { gastosVariaveis, proximosFixos } from '@/dominio/plano'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useCategorias, useContas } from '@/funcionalidades/cadastros/api'
import { useDevedores } from '@/funcionalidades/devedores/api'
import { useLancamentosDoMes } from '@/funcionalidades/lancamentos/api'
import { useFixos, useMetas, useMovimentos, useTeto } from '@/funcionalidades/plano/api'
import { Teto } from '@/funcionalidades/plano/componentes/Teto'
import type { Meta } from '@/funcionalidades/plano/esquema'
import { dataDeHoje } from '@/lib/agora'
import { type CartaoEmUso, useCartoes } from './-cartoes'
import { usePatrimonio } from './-patrimonio'

export const Route = createFileRoute('/')({ component: Inicio })

function Inicio() {
  const { uid } = useUsuario()
  const hoje = dataDeHoje()
  const mes = mesDaData(hoje)
  const contas = useContas(uid).data ?? []
  const categorias = useCategorias(uid).data ?? []
  const { patrimonio, saldos, guardados } = usePatrimonio(uid, contas, hoje)
  const cartoes = useCartoes(uid, contas, hoje)
  const lancamentos = useLancamentosDoMes(uid, mes)
  const teto = useTeto(uid, mes)
  const fixos = useFixos(uid)
  const metas = useMetas(uid)
  const devedores = useDevedores(uid)

  const limite = teto.data?.limiteCentavos
  const gasto = lancamentos.data
    ? gastosVariaveis(lancamentos.data, categorias, teto.data?.categoriasFora ?? [])
    : 0
  const pessoas = (devedores.data ?? []).map((d) => ({
    id: d.id,
    nome: d.nome,
    resumo: resumoDoDevedor(d.dividas, d.recebimentos, mes),
  }))
  const proximos = proximosFixos(fixos.data ?? [], hoje, 7)
  const avisos = montarAvisos({
    hoje,
    mesAtual: mes,
    cartoes: (cartoes.dados ?? []).map((c) => ({ ...c, nome: c.conta.nome })),
    devedores: pessoas,
    vencendo: proximosFixos(fixos.data ?? [], hoje, 3).map((p) => p.fixo),
  })
  const aPagar =
    cartoes.dados &&
    fixos.data &&
    contasAPagar(
      cartoes.dados,
      fixos.data,
      contas.filter((c) => c.tipo === 'cartao').map((c) => c.id),
      hoje,
    )
  const totais = calcularTotais(
    separarPrevistos(lancamentos.data ?? [], hoje).realizados,
    categorias,
  )
  // Uma leitura que falhou não pode passar por "nada a mostrar".
  const consultas = [
    lancamentos,
    teto,
    fixos,
    metas,
    devedores,
    saldos,
    guardados,
    ...cartoes.falhas,
  ]
  const falhou = consultas.find((c) => c.isError)

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold first-letter:uppercase">{formatarMes(mes)}</h1>
        <div className="-mr-3 flex">
          <BotaoOlho />
          <BotaoConfiguracoes />
        </div>
      </div>

      {falhou && (
        <EstadoErro
          erro={falhou.error}
          aoTentar={() => {
            for (const consulta of consultas) if (consulta.isError) consulta.refetch()
          }}
        />
      )}

      {teto.data === undefined || !lancamentos.data ? (
        !falhou && <EstadoCarregando oQue="o mês" />
      ) : limite ? (
        <Teto limiteCentavos={limite} gastoCentavos={gasto} hoje={hoje} />
      ) : (
        <div className="flex flex-col items-start gap-4">
          <p className="max-w-prose text-lg text-muted-foreground">
            Defina quanto pode gastar por mês com o que é escolha sua, e veja aqui quanto resta.
          </p>
          <Button asChild>
            <Link to="/plano">Montar meu plano</Link>
          </Button>
        </div>
      )}

      <ListaDeAvisos avisos={avisos} />

      {aPagar && (aPagar.cartoes.length > 0 || aPagar.totalCentavos > 0) && (
        <ContasAPagar aPagar={aPagar} />
      )}

      <nav aria-label="Resumo" className="flex flex-col rounded-3xl bg-card px-4 py-2">
        {lancamentos.data && (
          <Linha
            para="/lancamentos"
            nome={`Gastos de ${nomeDoMes(mes)}`}
            detalhe={
              <>
                Entrou <Dinheiro centavos={totais.entradasCentavos} />
              </>
            }
            valor={<Dinheiro centavos={totais.gastosCentavos} />}
          />
        )}
        {patrimonio && (
          <Linha
            para="/contas"
            nome="Saldo das contas"
            valor={<Dinheiro centavos={patrimonio?.contasCentavos ?? 0} />}
          />
        )}
        {devedores.data && pessoas.length === 0 && (
          <Linha para="/te-deve" nome="Te deve" detalhe="Alguém usa seu cartão? Anote aqui" />
        )}
        {pessoas.map(({ id, nome, resumo }) => (
          <Linha
            key={id}
            para="/te-deve"
            nome={`${nome} te deve`}
            detalhe={resumo.proximo ? `em ${nomeDoMes(resumo.proximo.mes)}` : 'Tudo pago'}
            valor={resumo.proximo && <Dinheiro centavos={resumo.proximo.faltaCentavos} />}
          />
        ))}
        {metas.data?.map((meta) => (
          <LinhaDaMeta key={meta.id} uid={uid} meta={meta} />
        ))}
        {patrimonio && (
          <Linha
            para="/patrimonio"
            nome="Patrimônio"
            valor={<Dinheiro centavos={patrimonio.totalCentavos} />}
          />
        )}
        <Linha para="/graficos" nome="Para onde foi o dinheiro" />
      </nav>

      {proximos.length > 0 && (
        <section aria-labelledby="proximos" className="flex flex-col gap-2">
          <h2 id="proximos" className="text-lg font-semibold">
            Próximos 7 dias
          </h2>
          <ul>
            {proximos.map(({ fixo, data }) => (
              <li key={`${fixo.id}-${data}`} className="flex min-h-11 items-center gap-4">
                <span className="w-12 text-muted-foreground tabular-nums">{formatarDia(data)}</span>
                <span className="min-w-0 flex-1 break-words">{fixo.descricao}</span>
                <Dinheiro centavos={fixo.valorCentavos} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function ContasAPagar({ aPagar }: { aPagar: APagar<CartaoEmUso> }) {
  const { mes, cartoes, fixosCentavos, totalCentavos } = aPagar
  return (
    <section aria-labelledby="a-pagar" className="flex flex-col gap-2">
      <h2 id="a-pagar" className="text-lg font-semibold">
        A pagar em {nomeDoMes(mes)}
      </h2>
      <div className="flex flex-col rounded-3xl bg-card px-4 py-2">
        {cartoes.map(({ cartao: { conta, dividida }, fatura, faltaCentavos }) => (
          <Linha
            key={conta.id}
            para="/cartoes"
            busca={{ cartao: conta.id }}
            nome={`Fatura ${conta.nome.replace(/^cartão /i, '')}`}
            detalhe={
              <>
                {dividida && 'sua parte, '}
                {fatura.situacao === 'aberta' && 'aberta, '}
                {fatura.situacao === 'vencida' ? 'venceu' : 'vence'} em {formatarDia(fatura.vence)}
              </>
            }
            valor={<Dinheiro centavos={faltaCentavos} />}
          />
        ))}
        <Linha
          para="/plano"
          nome="Gastos fixos"
          detalhe={cartoes.length > 0 && 'os que não vêm na fatura'}
          valor={<Dinheiro centavos={fixosCentavos} />}
        />
        <p className="flex min-h-14 items-center justify-between gap-3 border-t pr-7 text-lg font-semibold">
          Total
          <Dinheiro centavos={totalCentavos} />
        </p>
      </div>
    </section>
  )
}

interface PropsDaLinha {
  para: LinkProps['to']
  busca?: { cartao: string }
  nome: string
  detalhe?: ReactNode
  valor?: ReactNode
}

function Linha({ para, busca, nome, detalhe, valor }: PropsDaLinha) {
  return (
    <Link
      to={para}
      {...(busca && { search: busca as never })}
      className="-mx-2 flex min-h-16 items-center gap-3 rounded-2xl px-2 py-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-medium break-words">{nome}</span>
        {detalhe && <span className="block text-sm text-muted-foreground">{detalhe}</span>}
      </span>
      {valor && <span className="text-lg font-semibold">{valor}</span>}
      <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
    </Link>
  )
}

function LinhaDaMeta({ uid, meta }: { uid: string; meta: Meta }) {
  const movimentos = useMovimentos(uid, meta.id)
  return (
    <Linha
      para="/plano"
      nome={meta.nome}
      detalhe={
        <>
          de <Dinheiro centavos={meta.alvoCentavos} />
        </>
      }
      valor={
        movimentos.data ? (
          <Dinheiro centavos={movimentos.data.guardadoCentavos} />
        ) : (
          <span className="text-sm font-normal text-muted-foreground">
            {movimentos.isError ? 'sem valor' : 'Somando…'}
          </span>
        )
      }
    />
  )
}
