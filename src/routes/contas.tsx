import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { toast } from 'sonner'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { Dinheiro } from '@/componentes/Dinheiro'
import { EstadoErro } from '@/componentes/Estados'
import { Folha } from '@/componentes/Folha'
import { Button } from '@/componentes/ui/button'
import { somarCentavos } from '@/dominio/dinheiro'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useArquivar, useContas, useSaldos, useSalvarConta } from '@/funcionalidades/cadastros/api'
import { FormularioConta } from '@/funcionalidades/cadastros/componentes/FormularioConta'
import { type Conta, TIPOS_DE_CONTA } from '@/funcionalidades/cadastros/esquema'
import { dataDeHoje } from '@/lib/agora'
import { mensagemDoErro } from '@/lib/erros'

export const Route = createFileRoute('/contas')({ component: Contas })

function Contas() {
  const { uid } = useUsuario()
  const contas = useContas(uid).data ?? []
  const saldos = useSaldos(uid, contas, dataDeHoje())
  const salvar = useSalvarConta(uid)
  const arquivar = useArquivar(uid, 'contas')
  const [aberta, setAberta] = useState<Conta | 'nova' | null>(null)
  const ativas = contas.filter((c) => !c.arquivada)
  const arquivadas = contas.filter((c) => c.arquivada)
  const editada = aberta !== 'nova' && aberta !== null ? aberta : undefined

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

      <ul className="flex flex-col">
        {ativas.map((conta) => (
          <li key={conta.id}>
            <button
              type="button"
              onClick={() => setAberta(conta)}
              className="-mx-2 flex min-h-16 w-[calc(100%+1rem)] items-center justify-between gap-4 rounded-lg px-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold">{conta.nome}</span>
                <span className="text-sm text-muted-foreground">
                  {TIPOS_DE_CONTA.find((t) => t.valor === conta.tipo)?.nome}
                </span>
              </span>
              {saldoDe(conta)}
            </button>
          </li>
        ))}
      </ul>
      <Button className="self-start" onClick={() => setAberta('nova')}>
        Nova conta
      </Button>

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
          titulo={editada ? 'Editar conta' : 'Nova conta'}
          aoFechar={() => setAberta(null)}
          ocupada={salvar.isPending || arquivar.isPending}
        >
          <FormularioConta
            conta={editada}
            textoDoBotao="Salvar conta"
            aoSalvar={async (id, dados) => {
              await salvar.mutateAsync({ id, nova: !editada, dados })
              toast.success('Conta salva')
              setAberta(null)
            }}
          />
          {editada && ativas.length > 1 && (
            <Button
              variant="ghost"
              disabled={arquivar.isPending}
              onClick={() => mudarArquivo(editada)}
            >
              Arquivar conta
            </Button>
          )}
        </Folha>
      )}
    </div>
  )
}
