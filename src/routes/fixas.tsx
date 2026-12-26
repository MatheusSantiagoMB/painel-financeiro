import { createFileRoute } from '@tanstack/react-router'
import { type ReactNode, useState } from 'react'
import { z } from 'zod'
import { AbasDespesas } from '@/componentes/AbasDespesas'
import { Dinheiro } from '@/componentes/Dinheiro'
import { EstadoCarregando, EstadoErro, EstadoVazio } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { mesDaData } from '@/dominio/datas'
import { listarParceladas, totalDasParceladas } from '@/dominio/parceladas'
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
  const { porMesCentavos, restanteCentavos } = totalDasParceladas(parceladas)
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
          <Secao id="parceladas" titulo="Parceladas" acao={null}>
            {faturas.isError && !faturas.data ? (
              <EstadoErro erro={faturas.error} aoTentar={() => faturas.refetch()} />
            ) : !faturas.data ? (
              <EstadoCarregando oQue="as parceladas" />
            ) : parceladas.length === 0 ? (
              <p className="max-w-prose text-muted-foreground">
                Nenhuma parcela em aberto. A compra em mais de uma vez no cartão aparece aqui
                sozinha.
              </p>
            ) : (
              <>
                <p>
                  <Dinheiro
                    centavos={porMesCentavos}
                    className="text-3xl font-semibold tracking-tight"
                  />
                  <span className="block text-muted-foreground">
                    nas próximas parcelas. Falta pagar <Dinheiro centavos={restanteCentavos} /> ao
                    todo
                  </span>
                </p>
                <ListaParceladas parceladas={parceladas} nomes={nomes} aoEscolher={setFolha} />
              </>
            )}
          </Secao>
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
