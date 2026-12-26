import { createFileRoute } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { z } from 'zod'
import { AbasDespesas } from '@/componentes/AbasDespesas'
import { Dinheiro } from '@/componentes/Dinheiro'
import { EstadoCarregando, EstadoErro, EstadoVazio } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { formatarMes, mesDaData } from '@/dominio/datas'
import { listarParceladas, preverParcelas, restanteDasParceladas } from '@/dominio/parceladas'
import { resumoDosFixos } from '@/dominio/plano'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useCategorias, useContas } from '@/funcionalidades/cadastros/api'
import { useFaturasAPartirDe } from '@/funcionalidades/lancamentos/api'
import { useFixos } from '@/funcionalidades/plano/api'
import { FolhaFixo } from '@/funcionalidades/plano/componentes/FolhaFixo'
import { ListaFixos } from '@/funcionalidades/plano/componentes/ListaFixos'
import { ListaParceladas } from '@/funcionalidades/plano/componentes/ListaParceladas'
import type { Fixo } from '@/funcionalidades/plano/esquema'
import { dataDeHoje } from '@/lib/agora'

export const Route = createFileRoute('/fixas')({
  // O Início manda direto para o cadastro do salário.
  validateSearch: z.object({ salario: z.literal(true).optional().catch(undefined) }),
  component: Fixas,
})

function Fixas() {
  const { uid } = useUsuario()
  const { salario } = Route.useSearch()
  const navegar = Route.useNavigate()
  const hoje = dataDeHoje()
  const contas = useContas(uid).data ?? []
  const categorias = useCategorias(uid).data ?? []
  const fixos = useFixos(uid)
  const [folha, setFolha] = useState<Fixo['tipo'] | Fixo | null>(salario ? 'entrada' : null)
  const todos = fixos.data ?? []
  const semFim = todos.filter((f) => f.tipo === 'saida' && f.fim === null)
  const { entradasCentavos, gastosCentavos, percentual } = resumoDosFixos(
    todos.filter((f) => f.tipo === 'entrada' || f.fim === null),
    mesDaData(hoje),
    0,
  )
  const nomes = new Map([...contas, ...categorias].map((c) => [c.id, c.nome]))
  const faturas = useFaturasAPartirDe(uid, mesDaData(hoje))
  const parceladas = listarParceladas(faturas.data ?? [], todos, contas, hoje)
  const previsao = preverParcelas(parceladas)
  const lista = (quais: Fixo[]) => (
    <ListaFixos
      arquivadas={new Set([...contas, ...categorias].filter((c) => c.arquivada).map((c) => c.id))}
      nomes={nomes}
      fixos={quais}
      aoEscolher={setFolha}
    />
  )

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <AbasDespesas />
      {fixos.isError && !fixos.data ? (
        <EstadoErro erro={fixos.error} aoTentar={() => fixos.refetch()} />
      ) : !fixos.data ? (
        <EstadoCarregando oQue="as despesas fixas" />
      ) : (
        <>
          <Button className="self-start" onClick={() => setFolha('saida')}>
            Nova despesa fixa
          </Button>
          {semFim.length > 0 ? (
            <Expansivel
              id="fixas"
              titulo="Todo mês"
              centavos={gastosCentavos}
              apoio={percentual !== null && `${percentual}% do que entra todo mês`}
            >
              {lista(semFim)}
            </Expansivel>
          ) : (
            <Secao id="fixas" titulo="Todo mês" acao={null}>
              <EstadoVazio acao={null}>
                Internet, academia, assinaturas: cadastre uma vez, e o app lança cada uma no dia do
                vencimento.
              </EstadoVazio>
            </Secao>
          )}
          {faturas.isError && !faturas.data ? (
            <EstadoErro erro={faturas.error} aoTentar={() => faturas.refetch()} />
          ) : !faturas.data ? (
            <EstadoCarregando oQue="as parceladas" />
          ) : (
            <>
              {previsao.length > 0 && (
                <Secao id="previsao" titulo="Parcelas por mês" acao={null}>
                  <ul>
                    {previsao.map(({ mes, centavos }) => (
                      <li key={mes} className="flex items-baseline gap-2 border-t py-2.5">
                        <span className="flex-1 first-letter:uppercase">{formatarMes(mes)}</span>
                        <span className="text-sm text-muted-foreground">falta</span>
                        <Dinheiro centavos={centavos} className="font-semibold" />
                      </li>
                    ))}
                  </ul>
                </Secao>
              )}
              {parceladas.length > 0 ? (
                <Expansivel
                  id="parceladas"
                  titulo="Minhas parceladas"
                  centavos={restanteDasParceladas(parceladas)}
                  apoio="falta pagar ao todo"
                >
                  <ListaParceladas parceladas={parceladas} nomes={nomes} aoEscolher={setFolha} />
                </Expansivel>
              ) : (
                <Secao id="parceladas" titulo="Minhas parceladas" acao={null}>
                  <p className="max-w-prose text-muted-foreground">
                    Nenhuma parcela em aberto. A compra em mais de uma vez no cartão aparece aqui
                    sozinha.
                  </p>
                </Secao>
              )}
            </>
          )}
          <Secao
            id="salario"
            titulo="Salário e outras entradas"
            acao={
              <Button variant="outline" onClick={() => setFolha('entrada')}>
                Adicionar
              </Button>
            }
          >
            {entradasCentavos > 0 || todos.some((f) => f.tipo === 'entrada') ? (
              lista(todos.filter((f) => f.tipo === 'entrada'))
            ) : (
              <p className="max-w-prose text-muted-foreground">
                Cadastre o seu salário para o Início mostrar quanto ainda dá para gastar.
              </p>
            )}
          </Secao>
        </>
      )}
      {folha !== null && (
        <FolhaFixo
          uid={uid}
          hoje={hoje}
          {...(typeof folha === 'string' ? { tipoInicial: folha } : { fixo: folha })}
          contas={contas}
          categorias={categorias}
          aoFechar={() => {
            setFolha(null)
            if (salario) navegar({ search: {}, replace: true })
          }}
        />
      )}
    </div>
  )
}

interface PropsExpansivel {
  id: string
  titulo: string
  centavos: number
  apoio: ReactNode
  children: ReactNode
}

/** Fechado, só o total. A lista abre com um toque. */
function Expansivel({ id, titulo, centavos, apoio, children }: PropsExpansivel) {
  return (
    <section aria-labelledby={id} className="rounded-3xl bg-card">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 rounded-3xl p-5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <h2 id={id} className="text-lg font-semibold">
              {titulo}
            </h2>
            <Dinheiro centavos={centavos} className="block text-3xl font-semibold tracking-tight" />
            {apoio && <span className="block text-muted-foreground">{apoio}</span>}
          </span>
          <ChevronDown
            aria-hidden="true"
            className="size-5 shrink-0 text-muted-foreground group-open:rotate-180"
          />
        </summary>
        <div className="px-5 pt-1 pb-5">{children}</div>
      </details>
    </section>
  )
}

function Secao(props: { id: string; titulo: string; acao: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={props.id} className="flex flex-col gap-3 rounded-3xl bg-card p-5">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
        <h2 id={props.id} className="text-lg font-semibold">
          {props.titulo}
        </h2>
        {props.acao}
      </div>
      {props.children}
    </section>
  )
}
