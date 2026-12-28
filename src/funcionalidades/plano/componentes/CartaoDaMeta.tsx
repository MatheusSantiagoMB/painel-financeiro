import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Barra } from '@/componentes/Barra'
import { Dinheiro } from '@/componentes/Dinheiro'
import { Desatualizado, EstadoCarregando, EstadoErro } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { formatarData, formatarMes, mesDaData } from '@/dominio/datas'
import { andamentoDaMeta } from '@/dominio/plano'
import { mensagemDoErro } from '@/lib/erros'
import { useExcluirMovimentoDaMeta, useMovimentos } from '../api'
import type { Meta } from '../esquema'
import { FolhaMeta } from './FolhaMeta'
import { FolhaMovimentoDaMeta } from './FolhaMovimentoDaMeta'

interface Props {
  uid: string
  hoje: string
  meta: Meta
  /** Na tela dela, a reserva ganha destaque. */
  reserva?: boolean
}

export function CartaoDaMeta({ uid, hoje, meta, reserva = false }: Props) {
  const consulta = useMovimentos(uid, meta.id)
  const excluir = useExcluirMovimentoDaMeta(uid)
  const [folha, setFolha] = useState<'guardar' | 'retirar' | 'editar' | null>(null)
  const [apagando, setApagando] = useState<string | null>(null)
  const mes = mesDaData(hoje)

  async function apagarMovimento(id: string) {
    try {
      await excluir.mutateAsync({ metaId: meta.id, id })
      toast.success('Registro excluído')
      setApagando(null)
    } catch (falha) {
      toast.error(`Não foi excluído. ${mensagemDoErro(falha)}`)
    }
  }

  if (consulta.isPending) return <EstadoCarregando oQue={meta.nome} />
  if (!consulta.data) {
    return <EstadoErro erro={consulta.error} aoTentar={() => consulta.refetch()} />
  }
  const { guardadoCentavos, movimentos } = consulta.data
  const andamento = andamentoDaMeta(meta, guardadoCentavos, mes)

  return (
    <article aria-label={meta.nome} className="flex flex-col gap-4 rounded-3xl border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h2 className="text-lg font-semibold break-words">
          {reserva ? 'Quanto você já tem' : meta.nome}
        </h2>
        <Button variant="outline" onClick={() => setFolha('editar')}>
          {reserva ? 'Mudar meta' : 'Editar'}
        </Button>
      </div>
      {consulta.isError && <Desatualizado aoTentar={() => consulta.refetch()} />}
      <p>
        <Dinheiro
          centavos={guardadoCentavos}
          className={
            reserva
              ? 'block text-4xl font-semibold tracking-tight'
              : 'text-2xl font-semibold tracking-tight'
          }
        />{' '}
        <span className="text-muted-foreground">
          de <Dinheiro centavos={meta.alvoCentavos} /> ({andamento.percentual}%)
        </span>
      </p>
      <Barra rotulo={`Andamento de ${meta.nome}`} percentual={andamento.percentual} />
      <p>
        {andamento.situacao === 'completa' ? (
          'Meta completa.'
        ) : (
          <>
            Faltam <Dinheiro centavos={andamento.faltaCentavos} className="font-semibold" />
            {andamento.porMesCentavos !== null && meta.prazo && (
              <>
                : <Dinheiro centavos={andamento.porMesCentavos} className="font-semibold" /> por mês
                até {formatarMes(meta.prazo)}
              </>
            )}
            {andamento.situacao === 'vencida' && ', e o prazo já passou. Escolha outro em Editar'}.
          </>
        )}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => setFolha('guardar')}>Depositar</Button>
        <Button
          variant="outline"
          disabled={guardadoCentavos <= 0}
          onClick={() => setFolha('retirar')}
        >
          Retirar
        </Button>
      </div>
      {movimentos.length > 0 && (
        <details open={reserva}>
          <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">Histórico</summary>
          <ul>
            {movimentos.map((m) => (
              <li key={m.id} className="flex min-h-12 flex-wrap items-center gap-x-3">
                <span className="flex-1">{formatarData(m.data)}</span>
                <Dinheiro centavos={m.valorCentavos} comSinal />
                {apagando === m.id ? (
                  <Button
                    variant="destructive"
                    disabled={excluir.isPending}
                    onClick={() => apagarMovimento(m.id)}
                  >
                    Confirmar
                  </Button>
                ) : (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Excluir registro de ${formatarData(m.data)}`}
                    onClick={() => setApagando(m.id)}
                  >
                    <Trash2 className="size-5" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
      {folha === 'editar' && (
        <FolhaMeta
          uid={uid}
          mes={mes}
          atual={meta}
          reserva={reserva}
          aoFechar={() => setFolha(null)}
        />
      )}
      {(folha === 'guardar' || folha === 'retirar') && (
        <FolhaMovimentoDaMeta
          uid={uid}
          hoje={hoje}
          meta={meta}
          retirar={folha === 'retirar'}
          guardadoCentavos={guardadoCentavos}
          reserva={reserva}
          aoFechar={() => setFolha(null)}
        />
      )}
    </article>
  )
}
