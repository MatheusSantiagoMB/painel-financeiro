import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { Dinheiro } from '@/componentes/Dinheiro'
import { EstadoCarregando, EstadoErro } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { formatarMes } from '@/dominio/datas'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useContas } from '@/funcionalidades/cadastros/api'
import { useFotos } from '@/funcionalidades/patrimonio/api'
import { FolhaGuardado } from '@/funcionalidades/patrimonio/componentes/FolhaGuardado'
import type { Guardado } from '@/funcionalidades/patrimonio/esquema'
import { dataDeHoje } from '@/lib/agora'
import { usePatrimonio } from './-patrimonio'

export const Route = createFileRoute('/patrimonio')({ component: Patrimonio })

function Patrimonio() {
  const { uid } = useUsuario()
  const contas = useContas(uid).data ?? []
  const { patrimonio, saldos, guardados } = usePatrimonio(uid, contas, dataDeHoje())
  const fotos = useFotos(uid)
  const [folha, setFolha] = useState<Guardado | 'novo' | null>(null)
  const consultas = [saldos, guardados, fotos]
  const falha = consultas.find((c) => c.isError)
  const meus = (guardados.data ?? []).filter((g) => g.meu)
  const deOutros = (guardados.data ?? []).filter((g) => !g.meu)

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Patrimônio</h1>
        <BotaoOlho />
      </div>
      {falha && (
        <EstadoErro
          erro={falha.error}
          aoTentar={() => {
            for (const c of consultas) if (c.isError) c.refetch()
          }}
        />
      )}
      {!patrimonio ? (
        !falha && <EstadoCarregando oQue="o patrimônio" />
      ) : (
        <>
          <section aria-label="Total">
            <p className="text-muted-foreground">Tudo que é seu, menos o que deve no cartão</p>
            <Dinheiro
              centavos={patrimonio.totalCentavos}
              className="text-4xl font-semibold tracking-tight"
            />
            <dl className="mt-4 flex flex-col">
              {[
                ['Nas contas', patrimonio.contasCentavos] as const,
                ['Guardado', patrimonio.guardadoCentavos] as const,
                ['Nos cartões, a pagar', patrimonio.cartoesCentavos] as const,
              ].map(([nome, centavos]) => (
                <div key={nome} className="flex justify-between gap-4 py-1.5">
                  <dt className="text-muted-foreground">{nome}</dt>
                  <dd>
                    <Dinheiro centavos={centavos} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="guardado" className="flex flex-col items-start gap-3">
            <h2 id="guardado" className="text-lg font-semibold">
              Guardado
            </h2>
            <p className="max-w-prose text-muted-foreground">
              Caixinhas, poupança e investimentos. Atualize o valor quando quiser, olhando no banco.
            </p>
            <Lista guardados={meus} aoAbrir={setFolha} />
            {deOutros.length > 0 && (
              <>
                <h3 className="mt-2 font-semibold">De outra pessoa, não soma no total</h3>
                <Lista guardados={deOutros} aoAbrir={setFolha} />
              </>
            )}
            <Button variant="outline" onClick={() => setFolha('novo')}>
              Adicionar valor guardado
            </Button>
          </section>

          {fotos.data && fotos.data.length > 1 && (
            <section aria-labelledby="evolucao">
              <h2 id="evolucao" className="mb-2 text-lg font-semibold">
                Mês a mês
              </h2>
              <table className="w-full">
                <thead className="sr-only">
                  <tr>
                    <th>Mês</th>
                    <th>Patrimônio</th>
                    <th>Mudança</th>
                  </tr>
                </thead>
                <tbody>
                  {fotos.data
                    .map((foto, i, todas) => ({ foto, antes: todas[i - 1] }))
                    .slice(-12)
                    .reverse()
                    .map(({ foto, antes }) => (
                      <tr key={foto.id}>
                        <th scope="row" className="py-2 text-left font-normal">
                          {formatarMes(foto.id)}
                        </th>
                        <td className="text-right font-semibold">
                          <Dinheiro centavos={foto.patrimonioCentavos} />
                        </td>
                        <td className="w-32 text-right text-sm">
                          {antes && (
                            <Dinheiro
                              centavos={foto.patrimonioCentavos - antes.patrimonioCentavos}
                              comSinal
                            />
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </section>
          )}
        </>
      )}
      {folha && (
        <FolhaGuardado
          uid={uid}
          atual={folha === 'novo' ? undefined : folha}
          aoFechar={() => setFolha(null)}
        />
      )}
    </div>
  )
}

function Lista({
  guardados,
  aoAbrir,
}: {
  guardados: Guardado[]
  aoAbrir: (guardado: Guardado) => void
}) {
  return (
    <ul className="w-full">
      {guardados.map((g) => (
        <li key={g.id}>
          <button
            type="button"
            onClick={() => aoAbrir(g)}
            className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center justify-between gap-4 rounded-2xl px-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
          >
            <span className="min-w-0 font-medium break-words">{g.nome}</span>
            <Dinheiro centavos={g.valorCentavos} className="font-semibold" />
          </button>
        </li>
      ))}
    </ul>
  )
}
