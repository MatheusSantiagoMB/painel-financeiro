import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { EstadoCarregando, EstadoErro, EstadoVazio } from '@/componentes/Estados'
import { SeletorMes } from '@/componentes/SeletorMes'
import { Button } from '@/componentes/ui/button'
import { formatarMes, mesDaData } from '@/dominio/datas'
import {
  calcularTotais,
  filtrarLancamentos,
  grupoDoLancamento,
  juntarTransferencias,
  separarPrevistos,
} from '@/dominio/lancamentos'
import { gastosVariaveis } from '@/dominio/plano'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useCategorias, useContas } from '@/funcionalidades/cadastros/api'
import { useLancamentosDoMes } from '@/funcionalidades/lancamentos/api'
import { BarraDeFiltros } from '@/funcionalidades/lancamentos/componentes/BarraDeFiltros'
import { FolhaLancamento } from '@/funcionalidades/lancamentos/componentes/FolhaLancamento'
import { ListaLancamentos } from '@/funcionalidades/lancamentos/componentes/ListaLancamentos'
import { Resumo } from '@/funcionalidades/lancamentos/componentes/Resumo'
import {
  esquemaFiltros,
  type FiltrosDaUrl,
  type Lancamento,
} from '@/funcionalidades/lancamentos/esquema'
import { useTeto } from '@/funcionalidades/plano/api'
import { FaixaDoTeto } from '@/funcionalidades/plano/componentes/Teto'
import { dataDeHoje } from '@/lib/agora'

export const Route = createFileRoute('/lancamentos')({
  validateSearch: esquemaFiltros,
  component: Lancamentos,
})

function Lancamentos() {
  const { uid } = useUsuario()
  const filtros = Route.useSearch()
  const navegar = Route.useNavigate()
  const hoje = dataDeHoje()
  const mes = filtros.mes ?? mesDaData(hoje)
  const contas = useContas(uid).data ?? []
  const categorias = useCategorias(uid).data ?? []
  const consulta = useLancamentosDoMes(uid, mes)
  const teto = useTeto(uid, mes)
  // Uma lista vazia abre a folha para um lançamento novo.
  const [grupo, setGrupo] = useState<Lancamento[] | null>(null)
  // Trocar a chave recria a barra e limpa o texto da busca.
  const [versaoDosFiltros, setVersaoDosFiltros] = useState(0)

  const mudar = (mudanca: Partial<FiltrosDaUrl>) =>
    navegar({ search: (atual) => ({ ...atual, ...mudanca }), replace: true })

  async function limparFiltros() {
    // Espera a URL mudar: a barra recriada lê o texto dela.
    await mudar({ busca: undefined, tipo: undefined, categoria: undefined, conta: undefined })
    setVersaoDosFiltros((v) => v + 1)
  }

  const todos = consulta.data ?? []
  const filtrados = filtrarLancamentos(todos, filtros, categorias)
  const { realizados, previstos } = separarPrevistos(filtrados, hoje)

  return (
    <div className="flex flex-col gap-5">
      <h1 className="sr-only">Lançamentos</h1>
      <div className="flex items-center justify-between">
        <SeletorMes mes={mes} aoMudar={(novo) => mudar({ mes: novo })} />
        <BotaoOlho />
      </div>

      {mes === mesDaData(hoje) && teto.data && consulta.data && (
        <FaixaDoTeto
          limiteCentavos={teto.data.limiteCentavos}
          gastoCentavos={gastosVariaveis(todos, categorias, teto.data.categoriasFora)}
          hoje={hoje}
        />
      )}
      {consulta.isPending && <EstadoCarregando oQue="lançamentos" />}
      {consulta.isError && <EstadoErro erro={consulta.error} aoTentar={() => consulta.refetch()} />}
      {consulta.isSuccess && todos.length === 0 && (
        <EstadoVazio
          acao={
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => setGrupo([])}>Registrar lançamento</Button>
              {mes !== mesDaData(hoje) && (
                <Button variant="outline" onClick={() => mudar({ mes: undefined })}>
                  Ir para o mês atual
                </Button>
              )}
            </div>
          }
        >
          Nada registrado em {formatarMes(mes)}. Anote um gasto, uma entrada ou uma transferência.
        </EstadoVazio>
      )}
      {consulta.isSuccess && todos.length > 0 && (
        <>
          <Resumo
            realizado={calcularTotais(realizados, categorias)}
            previsto={calcularTotais(previstos, categorias)}
          />
          <BarraDeFiltros
            key={versaoDosFiltros}
            filtros={filtros}
            contas={contas}
            categorias={categorias}
            aoMudar={mudar}
          />
          {filtrados.length === 0 ? (
            <EstadoVazio acao={<Button onClick={limparFiltros}>Limpar filtros</Button>}>
              Nenhum lançamento de {formatarMes(mes)} combina com esses filtros.
            </EstadoVazio>
          ) : (
            <ListaLancamentos
              lancamentos={juntarTransferencias(filtrados)}
              todos={todos}
              contas={contas}
              categorias={categorias}
              hoje={hoje}
              aoEscolher={(lancamento) => setGrupo(grupoDoLancamento(lancamento, todos))}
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
    </div>
  )
}
