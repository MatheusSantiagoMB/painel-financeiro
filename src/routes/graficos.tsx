import { createFileRoute, Link } from '@tanstack/react-router'
import { z } from 'zod'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { Dinheiro } from '@/componentes/Dinheiro'
import { EstadoCarregando, EstadoErro } from '@/componentes/Estados'
import { fundoDaCor } from '@/componentes/Figura'
import { IconeCategoria } from '@/componentes/IconeCategoria'
import { SeletorMes } from '@/componentes/SeletorMes'
import { ateOMesmoDia, gastosPorCategoria, mudanca } from '@/dominio/analise'
import { mesDaData, nomeDoMes, somarMesesAoMes } from '@/dominio/datas'
import { calcularTotais, separarPrevistos } from '@/dominio/lancamentos'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useCategorias } from '@/funcionalidades/cadastros/api'
import { useLancamentosDosMeses } from '@/funcionalidades/lancamentos/api'
import { dataDeHoje } from '@/lib/agora'

export const Route = createFileRoute('/graficos')({
  validateSearch: z.object({
    mes: z
      .string()
      .regex(/^20\d{2}-(0[1-9]|1[0-2])$/)
      .optional()
      .catch(undefined),
  }),
  component: Graficos,
})

const MESES = 6

function Graficos() {
  const { uid } = useUsuario()
  const navegar = Route.useNavigate()
  const hoje = dataDeHoje()
  const mesAtual = mesDaData(hoje)
  const mes = Route.useSearch().mes ?? mesAtual
  const categorias = useCategorias(uid).data ?? []
  const meses = Array.from({ length: MESES }, (_, i) => somarMesesAoMes(mes, i + 1 - MESES))
  const consultas = useLancamentosDosMeses(uid, meses)
  const falha = consultas.find((c) => c.isError)
  const prontos = consultas.every((c) => c.data)

  const porMes = meses.map((m, i) => {
    const { realizados } = separarPrevistos(consultas[i]?.data ?? [], hoje)
    return { mes: m, realizados, totais: calcularTotais(realizados, categorias) }
  })
  // Os meses de antes de começar a usar o app ficariam zerados.
  const primeiro = porMes.findIndex((m) => m.realizados.length > 0)
  const comUso = porMes.slice(primeiro < 0 ? -1 : primeiro)
  const atual = porMes.at(-1)
  const anterior = porMes.at(-2)
  const pelaMetade = mes === mesAtual
  const doAnterior = anterior
    ? pelaMetade
      ? ateOMesmoDia(anterior.realizados, anterior.mes, hoje)
      : anterior.realizados
    : []
  const gastos = gastosPorCategoria(atual?.realizados ?? [], doAnterior, categorias)
  // Sem nada antes, a comparação só faria barulho.
  const compara = doAnterior.length > 0
  const maior = Math.max(
    1,
    ...porMes.flatMap(({ totais }) => [totais.entradasCentavos, totais.gastosCentavos]),
  )
  const largura = (centavos: number) => `${Math.max(0, Math.round((centavos * 100) / maior))}%`

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <h1 className="sr-only">Gráficos</h1>
      <div className="flex items-center justify-between gap-3">
        <SeletorMes
          mes={mes}
          aoMudar={(novo) => navegar({ search: { mes: novo }, replace: true })}
        />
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
      {!prontos && !falha && <EstadoCarregando oQue="os gráficos" />}
      {prontos && atual && (
        <>
          <section aria-labelledby="para-onde" className="flex flex-col gap-4">
            <div>
              <h2 id="para-onde" className="text-lg font-semibold">
                Para onde foi o dinheiro
              </h2>
              <p className="text-muted-foreground">
                <Dinheiro centavos={atual.totais.gastosCentavos} className="text-foreground" /> em{' '}
                {nomeDoMes(mes)}
                {compara &&
                  `, comparado com ${nomeDoMes(somarMesesAoMes(mes, -1))}${pelaMetade ? ' até o mesmo dia' : ''}`}
                .
              </p>
            </div>
            {gastos.length === 0 ? (
              <p>Nenhum gasto neste mês.</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {gastos.map((gasto) => {
                  const categoria = categorias.find((c) => c.id === gasto.categoriaId)
                  const diferenca = compara ? mudanca(gasto) : 0
                  return (
                    <li key={gasto.categoriaId ?? 'sem'}>
                      <Link
                        to="/lancamentos"
                        search={{ mes, categoria: gasto.categoriaId ?? undefined, tipo: 'saida' }}
                        className="-mx-2 flex items-center gap-3 rounded-2xl px-2 py-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
                      >
                        <IconeCategoria
                          icone={categoria?.icone ?? 'etiqueta'}
                          cor={categoria?.cor ?? 'cinza'}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex justify-between gap-3">
                            <span className="truncate font-medium">
                              {categoria?.nome ?? 'Sem categoria'}
                            </span>
                            <Dinheiro centavos={gasto.gastoCentavos} className="font-semibold" />
                          </span>
                          <span
                            aria-hidden="true"
                            className={`mt-1.5 block h-3 rounded-full ${fundoDaCor(categoria?.cor ?? 'cinza')}`}
                            style={{ width: `${gasto.tamanho}%` }}
                          />
                          {diferenca !== 0 && (
                            <span className="mt-1 block text-sm text-muted-foreground">
                              <Dinheiro centavos={Math.abs(diferenca)} />{' '}
                              {diferenca > 0 ? 'a mais' : 'a menos'}
                            </span>
                          )}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="seis-meses">
            <h2 id="seis-meses" className="text-lg font-semibold">
              O que entrou e o que saiu
            </h2>
            <table className="mt-2 w-full">
              <thead className="sr-only">
                <tr>
                  <th>Mês</th>
                  <th>Entrou e saiu</th>
                </tr>
              </thead>
              <tbody>
                {comUso.map(({ mes: m, totais }) => (
                  <tr key={m} className="align-top">
                    <th scope="row" className="w-24 py-2.5 text-left font-normal">
                      <span className="first-letter:uppercase">{nomeDoMes(m)}</span>
                    </th>
                    <td className="py-2.5">
                      {(
                        [
                          ['Entrou', totais.entradasCentavos, 'bg-entrada'],
                          ['Saiu', totais.gastosCentavos, 'bg-saida'],
                        ] as const
                      ).map(([nome, centavos, cor]) => (
                        <div key={nome} className="mb-1.5">
                          <span className="flex justify-between gap-3 text-sm">
                            <span className="text-muted-foreground">{nome}</span>
                            <Dinheiro centavos={centavos} />
                          </span>
                          <span
                            aria-hidden="true"
                            className={`mt-1 block h-3 rounded-full ${cor}`}
                            style={{ width: largura(centavos) }}
                          />
                        </div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  )
}
