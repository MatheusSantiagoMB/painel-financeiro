import { createFileRoute, Link } from '@tanstack/react-router'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { BotaoOlho } from '@/componentes/BotaoOlho'
import { Dinheiro } from '@/componentes/Dinheiro'
import { EstadoCarregando, EstadoErro } from '@/componentes/Estados'
import { Folha } from '@/componentes/Folha'
import { Button } from '@/componentes/ui/button'
import { formatarData } from '@/dominio/datas'
import { useCaixinha, useExcluirMovimento } from '@/funcionalidades/casa/api'
import { FolhaMovimento } from '@/funcionalidades/casa/componentes/FolhaMovimento'
import { useCasa } from '@/funcionalidades/casa/contexto'
import type { Movimento } from '@/funcionalidades/casa/esquema'
import { dataDeHoje } from '@/lib/agora'
import { mensagemDoErro } from '@/lib/erros'

export const Route = createFileRoute('/casa/caixinha')({ component: Caixinha })

function Caixinha() {
  const { eu, pessoas } = useCasa()
  const caixinha = useCaixinha()
  const excluir = useExcluirMovimento()
  const [aberta, setAberta] = useState<'guardar' | 'retirar' | null>(null)
  const [apagando, setApagando] = useState<Movimento | null>(null)

  async function confirmarExclusao(movimento: Movimento) {
    try {
      await excluir.mutateAsync(movimento.id)
      toast.success('Registro excluído')
      setApagando(null)
    } catch (falha) {
      toast.error(`Não foi excluído. ${mensagemDoErro(falha)}`)
    }
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="flex items-center justify-between">
        <Link to="/casa" className="flex min-h-11 items-center underline">
          Voltar para a casa
        </Link>
        <BotaoOlho />
      </div>
      <h1 className="-mt-4 text-3xl font-semibold tracking-tight">Caixinha da casa</h1>
      {caixinha.isPending && <EstadoCarregando oQue="a caixinha" />}
      {caixinha.isError && <EstadoErro erro={caixinha.error} aoTentar={() => caixinha.refetch()} />}
      {caixinha.data && (
        <>
          <p>
            <span className="block text-muted-foreground">Guardado</span>
            <Dinheiro
              centavos={caixinha.data.saldoCentavos}
              className="text-4xl font-semibold tracking-tight"
            />
          </p>
          <div className="flex gap-3">
            <Button size="lg" className="text-base" onClick={() => setAberta('guardar')}>
              Guardar
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="text-base"
              disabled={caixinha.data.saldoCentavos <= 0}
              onClick={() => setAberta('retirar')}
            >
              Retirar
            </Button>
          </div>
          <p className="max-w-prose text-sm text-muted-foreground">
            Aqui fica o registro de quem guardou e retirou. Nada disso entra sozinho no painel
            individual de ninguém.
          </p>
          {caixinha.data.movimentos.length === 0 ? (
            <p className="text-lg text-muted-foreground">
              Nada guardado ainda. Comecem com qualquer valor.
            </p>
          ) : (
            <ul>
              {caixinha.data.movimentos.map((m) => (
                <li key={m.id} className="flex min-h-16 items-center gap-3 border-b py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold break-words">{m.descricao}</span>
                    <span className="text-sm text-muted-foreground">
                      {pessoas.find((p) => p.pessoaId === m.pessoaId)?.nome ?? 'Quem saiu'},{' '}
                      {formatarData(m.data)}
                    </span>
                  </span>
                  <Dinheiro centavos={m.valorCentavos} comSinal className="font-semibold" />
                  {(eu.lanca || m.pessoaId === eu.pessoaId) && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="-mr-3"
                      aria-label={`Excluir ${m.descricao}`}
                      onClick={() => setApagando(m)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {caixinha.data.movimentos.length === 100 && (
            <p className="text-sm text-muted-foreground">
              A lista mostra os 100 últimos registros. O total soma todos.
            </p>
          )}
          {aberta && (
            <FolhaMovimento
              retirar={aberta === 'retirar'}
              saldoCentavos={caixinha.data.saldoCentavos}
              hoje={dataDeHoje()}
              eu={eu}
              pessoas={pessoas}
              aoFechar={() => setAberta(null)}
            />
          )}
        </>
      )}
      {apagando && (
        <Folha
          titulo="Excluir este registro?"
          aoFechar={() => setApagando(null)}
          ocupada={excluir.isPending}
        >
          <p>
            {apagando.descricao}, <Dinheiro centavos={apagando.valorCentavos} comSinal />. O total
            da caixinha muda para todos.
          </p>
          <Button
            variant="destructive"
            size="lg"
            className="text-base"
            disabled={excluir.isPending}
            onClick={() => confirmarExclusao(apagando)}
          >
            {excluir.isPending ? 'Excluindo…' : 'Excluir registro'}
          </Button>
        </Folha>
      )}
    </div>
  )
}
