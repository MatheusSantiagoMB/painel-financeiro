import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { Dinheiro } from '@/componentes/Dinheiro'
import { EstadoCarregando, EstadoErro, EstadoVazio } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select'
import {
  calcularPartes,
  diferencaDoTotal,
  ehDeTodos,
  semDivisao,
  totalDosItens,
} from '@/dominio/casa'
import { formatarData, formatarMes } from '@/dominio/datas'
import {
  aindaVaiAoPainel,
  chaveDosItens,
  FaltaDividir,
  useConcluirFatura,
  useDividir,
  useEditarFatura,
  useFaturas,
  useItens,
  useSalvandoDivisao,
} from '@/funcionalidades/casa/api'
import { FolhaFatura } from '@/funcionalidades/casa/componentes/FolhaFatura'
import { FolhaItem } from '@/funcionalidades/casa/componentes/FolhaItem'
import { LinhaDoItem } from '@/funcionalidades/casa/componentes/LinhaDoItem'
import { PartesDaFatura } from '@/funcionalidades/casa/componentes/PartesDaFatura'
import { useCasa } from '@/funcionalidades/casa/contexto'
import { type Fatura, type Item, nomeDoCartao } from '@/funcionalidades/casa/esquema'
import { useCasaAtual } from '@/lib/acessos'
import { dataDeHoje } from '@/lib/agora'
import { mensagemDoErro } from '@/lib/erros'

export const Route = createFileRoute('/casa/fatura/$faturaId')({
  validateSearch: z.object({ pessoa: z.string().optional().catch(undefined) }),
  component: PaginaDaFatura,
})

function PaginaDaFatura() {
  const { faturaId } = Route.useParams()
  const faturas = useFaturas()
  const itens = useItens(faturaId)
  const fatura = faturas.data?.find((f) => f.id === faturaId)
  const erro = faturas.error ?? itens.error

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="flex items-center justify-between">
        <Link to="/casa" className="flex min-h-11 items-center underline">
          Voltar para a casa
        </Link>
        <BotaoOlho />
      </div>
      {fatura && itens.data ? (
        <>
          {erro && (
            <div>
              <p>Esta lista pode estar desatualizada.</p>
              <EstadoErro
                erro={erro}
                aoTentar={() => {
                  faturas.refetch()
                  itens.refetch()
                }}
              />
            </div>
          )}
          <Conteudo
            fatura={fatura}
            itens={itens.data}
            desatualizada={erro !== null}
            conferindo={itens.isFetching}
          />
        </>
      ) : erro ? (
        <EstadoErro
          erro={erro}
          aoTentar={() => {
            faturas.refetch()
            itens.refetch()
          }}
        />
      ) : faturas.data && !fatura ? (
        <EstadoVazio
          acao={
            <Button asChild>
              <Link to="/casa">Ver as faturas</Link>
            </Button>
          }
        >
          Esta fatura não existe mais.
        </EstadoVazio>
      ) : (
        <EstadoCarregando oQue="a fatura" />
      )}
    </div>
  )
}

interface PropsDoConteudo {
  fatura: Fatura
  itens: Item[]
  /** A última leitura falhou: nada que dependa da lista inteira pode ser gravado. */
  desatualizada: boolean
  conferindo: boolean
}

function Conteudo({ fatura, itens, desatualizada, conferindo }: PropsDoConteudo) {
  const cliente = useQueryClient()
  const casa = useCasaAtual()
  const { eu, pessoas } = useCasa()
  const { pessoa: filtro } = Route.useSearch()
  const navegar = Route.useNavigate()
  const [item, setItem] = useState<Item | 'novo' | null>(null)
  const [editandoFatura, setEditandoFatura] = useState(false)
  const avisarFalha = (falha: unknown) =>
    toast.error(`A divisão não foi salva. ${mensagemDoErro(falha)}`)
  const dividir = useDividir(fatura.id, avisarFalha)
  const concluir = useConcluirFatura(fatura.id)
  const editar = useEditarFatura(fatura.id)
  const salvando = useSalvandoDivisao(fatura.id)

  const ocupada = salvando || conferindo || desatualizada
  const aberta = fatura.situacao === 'aberta'
  const dividindo = aberta && eu.lanca
  const ativas = pessoas.filter((p) => p.ativa).map((p) => p.pessoaId)
  const faltam = semDivisao(itens)
  const total = totalDosItens(itens)
  const partes = aberta ? calcularPartes(itens, ativas) : (fatura.partes ?? {})
  const diferenca = diferencaDoTotal(total, fatura.totalInformadoCentavos)
  const mostrarCartao = new Set(itens.map((i) => i.finalCartao)).size > 1
  // Enquanto divide, a lista fica inteira: um item não pode sumir debaixo do dedo.
  const visiveis = dividindo || !filtro ? itens : itens.filter((i) => i.divisao?.includes(filtro))

  function irParaProxima() {
    const alvo = document.getElementById(`item-${faltam[0]?.id}`)
    alvo?.scrollIntoView({ block: 'center' })
    alvo?.focus({ preventScroll: true })
  }

  function dividirOResto() {
    const anteriores = faltam.map(({ id, divisao, sugerida }) => ({ id, divisao, sugerida }))
    dividir.mutate(faltam.map(({ id }) => ({ id, divisao: ativas, sugerida: false })))
    toast(`${faltam.length} compras divididas por todos`, {
      action: { label: 'Desfazer', onClick: () => desfazer(anteriores) },
      duration: 10_000,
    })
  }

  /** Devolve só o que continua de todos: o que foi mudado depois do botão fica como está. */
  function desfazer(anteriores: Pick<Item, 'id' | 'divisao' | 'sugerida'>[]) {
    const agora = cliente.getQueryData<Item[]>(chaveDosItens(casa, fatura.id)) ?? []
    const intactos = anteriores.filter((anterior) =>
      ehDeTodos(agora.find((i) => i.id === anterior.id)?.divisao ?? null, ativas),
    )
    if (intactos.length > 0) dividir.mutate(intactos)
  }

  async function aoConcluir() {
    try {
      await concluir.mutateAsync(ativas)
      toast.success(
        aindaVaiAoPainel(fatura.mes, dataDeHoje())
          ? 'Fatura concluída. A parte de cada um entra no painel de cada um.'
          : 'Fatura concluída. Por ser antiga, ela não muda o painel individual de ninguém.',
      )
      window.scrollTo({ top: 0 })
    } catch (falha) {
      toast.error(
        falha instanceof FaltaDividir
          ? 'Ainda há compra sem divisão. Confira a lista.'
          : `Não foi concluída. ${mensagemDoErro(falha)}`,
      )
    }
  }

  async function reabrir() {
    try {
      await editar.mutateAsync({ situacao: 'aberta' })
      toast.success('Fatura reaberta. Corrija e conclua de novo.')
    } catch (falha) {
      toast.error(`Não foi reaberta. ${mensagemDoErro(falha)}`)
    }
  }

  return (
    <>
      <div className="-mt-4">
        <h1 className="text-3xl font-semibold tracking-tight">
          {nomeDoCartao(fatura.cartao)}, {formatarMes(fatura.mes)}
        </h1>
        <p className="mt-1 text-muted-foreground">
          Vence em {formatarData(fatura.vencimento)}. {aberta ? 'Em divisão.' : 'Concluída.'}
        </p>
        <Dinheiro centavos={total} className="mt-3 block text-4xl font-semibold tracking-tight" />
        {fatura.totalInformadoCentavos !== null && itens.length > 0 && (
          <p className={diferenca ? 'mt-1 text-destructive' : 'mt-1 text-muted-foreground'}>
            {diferenca === null ? (
              'A soma bate com o total da fatura.'
            ) : diferenca.centavos > 0 ? (
              <>
                Faltam <Dinheiro centavos={diferenca.centavos} /> para o total da fatura. Confira se
                alguma compra ficou de fora.
              </>
            ) : (
              <>
                A soma passa <Dinheiro centavos={-diferenca.centavos} /> do total da fatura. Confira
                se alguma compra entrou a mais.
              </>
            )}
          </p>
        )}
        {eu.lanca && (
          <div className="mt-4 flex flex-wrap gap-3">
            {aberta ? (
              <>
                <Button variant="outline" onClick={() => setItem('novo')}>
                  Lançar compra
                </Button>
                <Button variant="outline" onClick={() => setEditandoFatura(true)}>
                  Editar fatura
                </Button>
              </>
            ) : (
              <Button variant="outline" disabled={editar.isPending} onClick={reabrir}>
                Reabrir para corrigir
              </Button>
            )}
          </div>
        )}
      </div>

      {itens.length > 0 && (
        <PartesDaFatura
          fatura={fatura}
          partes={partes}
          pessoas={pessoas}
          euId={eu.pessoaId}
          podeMarcar={eu.lanca}
        />
      )}

      <section aria-labelledby="titulo-compras">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-compras" className="text-lg font-semibold">
            Compras
          </h2>
          {dividindo && faltam.length > 0 && ativas.length > 1 && (
            <Button variant="outline" disabled={ocupada} onClick={dividirOResto}>
              Resto é de todos
            </Button>
          )}
          {!dividindo && itens.length > 0 && (
            <NativeSelect
              aria-label="Mostrar compras de"
              value={filtro ?? ''}
              onChange={(e) =>
                navegar({ search: { pessoa: e.target.value || undefined }, replace: true })
              }
            >
              <NativeSelectOption value="">Compras de todos</NativeSelectOption>
              {pessoas.map((p) => (
                <NativeSelectOption key={p.pessoaId} value={p.pessoaId}>
                  Só de {p.nome}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </div>
        {visiveis.length === 0 ? (
          <p className="py-4 text-muted-foreground">
            {itens.length > 0
              ? 'Nenhuma compra desta pessoa na fatura.'
              : dividindo
                ? 'Nenhuma compra ainda. Lance a primeira.'
                : 'Nenhuma compra ainda.'}
          </p>
        ) : (
          <ul>
            {visiveis.map((i) => (
              <LinhaDoItem
                key={i.id}
                item={i}
                pessoas={pessoas}
                mostrarCartao={mostrarCartao}
                pessoaId={filtro ?? eu.pessoaId}
                edicao={
                  dividindo
                    ? {
                        aoDividir: (divisao) =>
                          dividir.mutate([{ id: i.id, divisao, sugerida: false }]),
                        aoEditar: () => setItem(i),
                      }
                    : undefined
                }
              />
            ))}
          </ul>
        )}
      </section>

      {dividindo && itens.length > 0 && (
        <section
          aria-label="Andamento da divisão"
          className="sticky bottom-[calc(5.75rem+env(safe-area-inset-bottom))] flex items-center gap-3 rounded-full border bg-card p-2 pl-5 md:bottom-4"
        >
          <p role="status" className="flex-1 font-semibold">
            {salvando
              ? 'Salvando…'
              : conferindo
                ? 'Conferindo com o banco…'
                : desatualizada
                  ? 'Sem conexão com o banco'
                  : faltam.length === 0
                    ? 'Tudo dividido e salvo'
                    : `${faltam.length === 1 ? 'Falta 1 compra' : `Faltam ${faltam.length} compras`} de ${itens.length}`}
          </p>
          {faltam.length > 0 ? (
            <Button variant="outline" onClick={irParaProxima}>
              Ir para a próxima
            </Button>
          ) : (
            <Button disabled={ocupada || concluir.isPending} onClick={aoConcluir}>
              {concluir.isPending ? 'Concluindo…' : 'Concluir fatura'}
            </Button>
          )}
        </section>
      )}

      {item && (
        <FolhaItem
          faturaId={fatura.id}
          pessoas={pessoas}
          item={item === 'novo' ? undefined : item}
          proximaOrdem={Math.max(-1, ...itens.map((i) => i.ordem)) + 1}
          dataInicial={dataDeHoje()}
          aoFechar={() => setItem(null)}
        />
      )}
      {editandoFatura && (
        <FolhaFatura
          fatura={fatura}
          pessoas={pessoas}
          aoFechar={() => setEditandoFatura(false)}
          aoExcluir={() => navegar({ to: '/casa' })}
        />
      )}
    </>
  )
}
