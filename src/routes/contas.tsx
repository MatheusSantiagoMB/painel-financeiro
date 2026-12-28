import { createFileRoute } from '@tanstack/react-router'
import { Banknote, ChartLine, CreditCard, Landmark, type LucideIcon, PiggyBank } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { toast } from 'sonner'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { Dinheiro } from '@/componentes/Dinheiro'
import { EstadoErro } from '@/componentes/Estados'
import { Figura } from '@/componentes/Figura'
import { Folha } from '@/componentes/Folha'
import { Button } from '@/componentes/ui/button'
import { somarCentavos } from '@/dominio/dinheiro'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useArquivar, useContas, useSaldos, useSalvarConta } from '@/funcionalidades/cadastros/api'
import { FormularioConta } from '@/funcionalidades/cadastros/componentes/FormularioConta'
import { type Conta, TIPOS_DE_CONTA } from '@/funcionalidades/cadastros/esquema'
import { dataDeHoje } from '@/lib/agora'
import type { Cor } from '@/lib/aparencia'
import { mensagemDoErro } from '@/lib/erros'

export const Route = createFileRoute('/contas')({ component: Contas })

function Contas() {
  const { uid } = useUsuario()
  const contas = useContas(uid).data ?? []
  const saldos = useSaldos(uid, contas, dataDeHoje())
  const salvar = useSalvarConta(uid)
  const arquivar = useArquivar(uid, 'contas')
  const [aberta, setAberta] = useState<Conta | 'nova' | 'cartao' | null>(null)
  // Cartão é dívida, e não dinheiro: fica em lista própria e fora do saldo total.
  const ativas = contas.filter((c) => !c.arquivada && c.tipo !== 'cartao')
  const cartoes = contas.filter((c) => !c.arquivada && c.tipo === 'cartao')
  const arquivadas = contas.filter((c) => c.arquivada)
  const editada = typeof aberta === 'object' && aberta !== null ? aberta : undefined
  const ehCartao = aberta === 'cartao' || editada?.tipo === 'cartao'
  const objeto = ehCartao ? 'cartão' : 'conta'

  async function mudarArquivo(conta: Conta) {
    try {
      await arquivar.mutateAsync({ id: conta.id, arquivada: !conta.arquivada })
      toast.success(conta.arquivada ? 'Conta reativada' : 'Conta arquivada')
      setAberta(null)
    } catch (falha) {
      toast.error(mensagemDoErro(falha))
    }
  }

  const saldoDe = (conta: Conta) => {
    const saldo = saldos.data?.[conta.id]
    return saldo === undefined ? (
      <span className="text-muted-foreground">{saldos.isError ? 'sem saldo' : 'Somando…'}</span>
    ) : (
      <Dinheiro centavos={saldo} className="font-semibold" />
    )
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Contas</h1>
          {saldos.data && (
            <p className="mt-1 text-lg text-muted-foreground">
              Saldo total hoje:{' '}
              <Dinheiro
                centavos={somarCentavos(ativas.map((c) => saldos.data[c.id] ?? 0))}
                className="font-semibold"
              />
            </p>
          )}
        </div>
        <BotaoOlho />
      </div>
      {saldos.isError && <EstadoErro erro={saldos.error} aoTentar={() => saldos.refetch()} />}

      <Lista contas={ativas} saldoDe={saldoDe} aoAbrir={setAberta} />
      <Button className="self-start" onClick={() => setAberta('nova')}>
        Nova conta
      </Button>

      <section aria-labelledby="cartoes" className="flex flex-col gap-3">
        <h2 id="cartoes" className="text-lg font-semibold">
          Cartões de crédito
        </h2>
        {cartoes.length > 0 ? (
          <Lista contas={cartoes} saldoDe={saldoDe} aoAbrir={setAberta} />
        ) : (
          <p className="text-muted-foreground">
            Cadastre o cartão para ver a fatura, as parcelas e quanto falta pagar.
          </p>
        )}
        <Button variant="outline" className="self-start" onClick={() => setAberta('cartao')}>
          Novo cartão
        </Button>
      </section>

      {arquivadas.length > 0 && (
        <section aria-labelledby="arquivadas" className="flex flex-col gap-2">
          <h2 id="arquivadas" className="text-lg font-semibold">
            Arquivadas
          </h2>
          <p className="text-sm text-muted-foreground">
            Não entram no saldo total. Os lançamentos delas continuam guardados.
          </p>
          <ul>
            {arquivadas.map((conta) => (
              <li key={conta.id} className="flex min-h-14 items-center justify-between gap-4">
                <span className="min-w-0 truncate">{conta.nome}</span>
                <span className="flex items-center gap-4">
                  {saldoDe(conta)}
                  <Button
                    variant="outline"
                    aria-label={`Reativar ${conta.nome}`}
                    disabled={arquivar.isPending}
                    onClick={() => mudarArquivo(conta)}
                  >
                    Reativar
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {aberta && (
        <Folha
          titulo={editada ? `Editar ${objeto}` : ehCartao ? 'Novo cartão' : 'Nova conta'}
          aoFechar={() => setAberta(null)}
          ocupada={salvar.isPending || arquivar.isPending}
        >
          <FormularioConta
            cartao={ehCartao}
            conta={editada}
            textoDoBotao={`Salvar ${objeto}`}
            aoSalvar={async (id, dados) => {
              await salvar.mutateAsync({ id, nova: !editada, dados })
              toast.success(ehCartao ? 'Cartão salvo' : 'Conta salva')
              setAberta(null)
            }}
          />
          {editada && (ehCartao || ativas.length > 1) && (
            <Button
              variant="outline"
              disabled={arquivar.isPending}
              onClick={() => mudarArquivo(editada)}
            >
              Arquivar {objeto}
            </Button>
          )}
        </Folha>
      )}
    </div>
  )
}

const DESENHOS: Record<Conta['tipo'], { Icone: LucideIcon; cor: Cor }> = {
  corrente: { Icone: Landmark, cor: 'azul' },
  poupanca: { Icone: PiggyBank, cor: 'petroleo' },
  dinheiro: { Icone: Banknote, cor: 'verde' },
  cartao: { Icone: CreditCard, cor: 'roxo' },
  investimento: { Icone: ChartLine, cor: 'ocre' },
}

interface PropsDaLista {
  contas: Conta[]
  saldoDe: (conta: Conta) => ReactNode
  aoAbrir: (conta: Conta) => void
}

function Lista({ contas, saldoDe, aoAbrir }: PropsDaLista) {
  return (
    <ul className="divide-y overflow-hidden rounded-3xl border bg-card empty:hidden">
      {contas.map((conta) => (
        <li key={conta.id}>
          <button
            type="button"
            onClick={() => aoAbrir(conta)}
            className="flex min-h-20 w-full items-center gap-3 px-4 py-3 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <Figura {...DESENHOS[conta.tipo]} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold break-words">{conta.nome}</span>
              <span className="text-sm text-muted-foreground">
                {conta.tipo === 'cartao'
                  ? `Fecha dia ${conta.diaFechamento}, vence dia ${conta.diaVencimento}`
                  : TIPOS_DE_CONTA.find((t) => t.valor === conta.tipo)?.nome}
              </span>
            </span>
            {saldoDe(conta)}
          </button>
        </li>
      ))}
    </ul>
  )
}
