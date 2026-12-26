import { createFileRoute } from '@tanstack/react-router'
import { cn } from 'cn'
import { type ReactNode, useState } from 'react'
import { z } from 'zod'
import { AbasDespesas } from '@/componentes/AbasDespesas'
import { Dinheiro } from '@/componentes/Dinheiro'
import { EstadoCarregando, EstadoErro, EstadoVazio } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { mesDaData } from '@/dominio/datas'
import {
  listarParceladas,
  listarParceladasDeOutro,
  type Parcelada,
  preverParcelas,
  restanteDasParceladas,
} from '@/dominio/parceladas'
import { resumoDosFixos } from '@/dominio/plano'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useCategorias, useContas } from '@/funcionalidades/cadastros/api'
import { useDevedores } from '@/funcionalidades/devedores/api'
import { useFaturasAPartirDe } from '@/funcionalidades/lancamentos/api'
import { useFixos } from '@/funcionalidades/plano/api'
import { FolhaFixo } from '@/funcionalidades/plano/componentes/FolhaFixo'
import { ListaFixos } from '@/funcionalidades/plano/componentes/ListaFixos'
import { ListaParceladas } from '@/funcionalidades/plano/componentes/ListaParceladas'
import { PrevisaoDasParcelas } from '@/funcionalidades/plano/componentes/PrevisaoDasParcelas'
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
  const devedores = useDevedores(uid)
  const deOutros = (devedores.data ?? [])
    .map((d) => ({ ...d, parceladas: listarParceladasDeOutro(d.dividas, contas, hoje) }))
    .filter((d) => d.parceladas.length > 0)
  const previsao = preverParcelas(
    parceladas,
    deOutros.flatMap((d) => d.parceladas),
  )
  const leituras = [faturas, devedores]
  const falha = leituras.find((l) => l.isError && !l.data)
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
          <Secao
            id="fixas"
            titulo="Todo mês"
            acao={<Button onClick={() => setFolha('saida')}>Nova despesa fixa</Button>}
          >
            {semFim.length > 0 ? (
              <>
                <p>
                  <Dinheiro
                    centavos={gastosCentavos}
                    className="text-3xl font-semibold tracking-tight"
                  />
                  {percentual !== null && (
                    <span className="block text-muted-foreground">
                      {percentual}% do que entra todo mês
                    </span>
                  )}
                </p>
                {lista(semFim)}
              </>
            ) : (
              <EstadoVazio acao={null}>
                Internet, academia, assinaturas: cadastre uma vez, e o app lança cada uma no dia do
                vencimento.
              </EstadoVazio>
            )}
          </Secao>
          {falha ? (
            <EstadoErro
              erro={falha.error}
              aoTentar={() => {
                for (const leitura of leituras) leitura.refetch()
              }}
            />
          ) : !faturas.data || !devedores.data ? (
            <EstadoCarregando oQue="as parceladas" />
          ) : (
            <>
              {previsao.length > 0 && (
                <Secao id="previsao" titulo="Parcelas por mês" acao={null}>
                  <PrevisaoDasParcelas previsao={previsao} outros={nomeDosOutros(deOutros)} />
                </Secao>
              )}
              <Secao id="parceladas" titulo="Minhas parceladas" acao={null}>
                {parceladas.length === 0 ? (
                  <p className="max-w-prose text-muted-foreground">
                    Nenhuma parcela em aberto. A compra em mais de uma vez no cartão aparece aqui
                    sozinha.
                  </p>
                ) : (
                  <>
                    <Restante parceladas={parceladas} />
                    <ListaParceladas parceladas={parceladas} nomes={nomes} aoEscolher={setFolha} />
                  </>
                )}
              </Secao>
              {deOutros.map((d) => (
                <Secao
                  key={d.id}
                  id={`parceladas-${d.id}`}
                  titulo={`Parceladas de ${d.nome}`}
                  acao={null}
                >
                  <Restante parceladas={d.parceladas} deOutro />
                  <ListaParceladas parceladas={d.parceladas} nomes={nomes} deOutro />
                </Secao>
              ))}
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

/** Com mais de uma pessoa, uma coluna só: no celular não cabem todas. */
const nomeDosOutros = (deOutros: { nome: string }[]) =>
  deOutros.length > 1 ? 'Outras pessoas' : (deOutros[0]?.nome ?? null)

function Restante(props: { parceladas: Parcelada<Fixo>[]; deOutro?: boolean }) {
  return (
    <p className="text-muted-foreground">
      <Dinheiro
        centavos={restanteDasParceladas(props.parceladas)}
        className={cn(
          'block text-3xl font-semibold tracking-tight',
          props.deOutro ? 'text-terceiro' : 'text-foreground',
        )}
      />
      {props.deOutro ? 'falta vir no cartão. Não conta nos seus gastos' : 'falta pagar ao todo'}
    </p>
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
