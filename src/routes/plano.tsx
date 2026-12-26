import { createFileRoute } from '@tanstack/react-router'
import { type ReactNode, useState } from 'react'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { Dinheiro } from '@/componentes/Dinheiro'
import { Desatualizado, EstadoCarregando, EstadoErro, EstadoVazio } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { mesDaData } from '@/dominio/datas'
import { gastosVariaveis, resumoDosFixos } from '@/dominio/plano'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useCategorias, useContas } from '@/funcionalidades/cadastros/api'
import { useLancamentosDoMes } from '@/funcionalidades/lancamentos/api'
import { useFixos, useMetas, useTeto } from '@/funcionalidades/plano/api'
import { CartaoDaMeta } from '@/funcionalidades/plano/componentes/CartaoDaMeta'
import { FolhaFixo } from '@/funcionalidades/plano/componentes/FolhaFixo'
import { FolhaMeta } from '@/funcionalidades/plano/componentes/FolhaMeta'
import { FolhaTeto } from '@/funcionalidades/plano/componentes/FolhaTeto'
import { ListaFixos } from '@/funcionalidades/plano/componentes/ListaFixos'
import { Teto } from '@/funcionalidades/plano/componentes/Teto'
import type { Fixo } from '@/funcionalidades/plano/esquema'
import { dataDeHoje } from '@/lib/agora'

export const Route = createFileRoute('/plano')({ component: Plano })

function Plano() {
  const { uid } = useUsuario()
  const hoje = dataDeHoje()
  const mes = mesDaData(hoje)
  const contas = useContas(uid).data ?? []
  const categorias = useCategorias(uid).data ?? []
  const teto = useTeto(uid, mes)
  const lancamentos = useLancamentosDoMes(uid, mes)
  const fixos = useFixos(uid)
  const metas = useMetas(uid)
  const [folha, setFolha] = useState<'teto' | 'meta' | 'fixo' | Fixo | null>(null)
  const fechar = () => setFolha(null)
  const erroDoTeto = teto.error ?? lancamentos.error
  const resumo = resumoDosFixos(fixos.data ?? [], mes, teto.data?.limiteCentavos ?? 0)

  return (
    <div className="flex max-w-2xl flex-col gap-10">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Plano</h1>
        <BotaoOlho />
      </div>

      <Secao
        id="teto"
        titulo="Gastos variáveis"
        acao={
          teto.data && (
            <Button variant="outline" onClick={() => setFolha('teto')}>
              Mudar teto
            </Button>
          )
        }
      >
        {erroDoTeto ? (
          <EstadoErro
            erro={erroDoTeto}
            aoTentar={() => {
              teto.refetch()
              lancamentos.refetch()
            }}
          />
        ) : teto.data === undefined || !lancamentos.data ? (
          <EstadoCarregando oQue="o teto" />
        ) : teto.data ? (
          <Teto
            limiteCentavos={teto.data.limiteCentavos}
            gastoCentavos={gastosVariaveis(lancamentos.data, categorias, teto.data.categoriasFora)}
            hoje={hoje}
          />
        ) : (
          <EstadoVazio acao={<Button onClick={() => setFolha('teto')}>Definir teto</Button>}>
            Escolha um valor por mês para sair, lanches, corridas e compras. O app mostra quanto
            ainda resta.
          </EstadoVazio>
        )}
      </Secao>

      <Secao
        id="fixos"
        titulo="Todo mês"
        acao={
          !!fixos.data?.length && (
            <Button variant="outline" onClick={() => setFolha('fixo')}>
              Adicionar
            </Button>
          )
        }
      >
        {fixos.isError ? (
          <EstadoErro erro={fixos.error} aoTentar={() => fixos.refetch()} />
        ) : !fixos.data ? (
          <EstadoCarregando oQue="os fixos" />
        ) : fixos.data.length === 0 ? (
          <EstadoVazio acao={<Button onClick={() => setFolha('fixo')}>Adicionar fixo</Button>}>
            Cadastre o salário e as contas que se repetem. O app lança cada um no dia certo, quando
            você abre.
          </EstadoVazio>
        ) : (
          <>
            <dl className="flex flex-wrap gap-x-8 gap-y-3">
              <Total nome="Entra">{resumo.entradasCentavos}</Total>
              <Total nome="Sai fixo">{resumo.gastosCentavos}</Total>
              {resumo.entradasCentavos > 0 && teto.data && (
                <Total nome="Sobra depois do teto">{resumo.sobraCentavos}</Total>
              )}
            </dl>
            <ListaFixos
              arquivadas={
                new Set([...contas, ...categorias].filter((c) => c.arquivada).map((c) => c.id))
              }
              fixos={fixos.data}
              hoje={hoje}
              aoEscolher={setFolha}
            />
          </>
        )}
      </Secao>

      <Secao
        id="metas"
        titulo="Metas"
        acao={
          !!metas.data?.length && (
            <Button variant="outline" onClick={() => setFolha('meta')}>
              Nova meta
            </Button>
          )
        }
      >
        {/* Com dados na tela, a falha vira aviso: trocar os cartões por um erro fecharia a folha
            aberta dentro deles, e repetir a gravação com outro id duplicaria. */}
        {metas.data && metas.isError && <Desatualizado aoTentar={() => metas.refetch()} />}
        {!metas.data ? (
          metas.isError ? (
            <EstadoErro erro={metas.error} aoTentar={() => metas.refetch()} />
          ) : (
            <EstadoCarregando oQue="as metas" />
          )
        ) : metas.data.length === 0 ? (
          <EstadoVazio acao={<Button onClick={() => setFolha('meta')}>Criar meta</Button>}>
            Junte para uma reserva, uma viagem ou uma compra e veja quanto guardar por mês.
          </EstadoVazio>
        ) : (
          <div className="flex flex-col gap-8">
            {metas.data.map((meta) => (
              <CartaoDaMeta key={meta.id} uid={uid} hoje={hoje} meta={meta} />
            ))}
          </div>
        )}
      </Secao>

      {folha === 'teto' && (
        <FolhaTeto
          uid={uid}
          mes={mes}
          teto={teto.data ?? null}
          categorias={categorias.filter((c) => c.tipo === 'saida')}
          aoFechar={fechar}
        />
      )}
      {folha === 'meta' && <FolhaMeta uid={uid} mes={mes} aoFechar={fechar} />}
      {folha !== null && folha !== 'teto' && folha !== 'meta' && (
        <FolhaFixo
          uid={uid}
          hoje={hoje}
          fixo={folha === 'fixo' ? undefined : folha}
          contas={contas}
          categorias={categorias}
          aoFechar={fechar}
        />
      )}
    </div>
  )
}

function Secao(props: { id: string; titulo: string; acao: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={props.id} className="flex flex-col gap-4">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h2 id={props.id} className="text-xl font-semibold">
          {props.titulo}
        </h2>
        {props.acao}
      </div>
      {props.children}
    </section>
  )
}

function Total({ nome, children }: { nome: string; children: number }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{nome}</dt>
      <dd className="text-lg font-semibold">
        <Dinheiro centavos={children} />
      </dd>
    </div>
  )
}
