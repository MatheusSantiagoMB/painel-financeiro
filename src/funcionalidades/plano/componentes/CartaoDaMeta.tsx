import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Dinheiro } from '@/componentes/Dinheiro'
import { Desatualizado, EstadoCarregando, EstadoErro } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { formatarData, formatarMes, mesDaData } from '@/dominio/datas'
import { andamentoDaMeta } from '@/dominio/plano'
import { mensagemDoErro } from '@/lib/erros'
import { useExcluirMovimentoDaMeta, useMovimentos } from '../api'
import type { Meta } from '../esquema'
import { Barra } from './Barra'
import { FolhaMeta } from './FolhaMeta'
import { FolhaMovimentoDaMeta } from './FolhaMovimentoDaMeta'

interface Props {
  uid: string
  hoje: string
  meta: Meta
}

export function CartaoDaMeta({ uid, hoje, meta }: Props) {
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
    <article aria-label={meta.nome} className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-lg font-semibold break-words">{meta.nome}</h3>
        <Button variant="outline" onClick={() => setFolha('editar')}>
          Editar
        </Button>
      </div>
      {consulta.isError && <Desatualizado aoTentar={() => consulta.refetch()} />}
      <p>
        <Dinheiro centavos={guardadoCentavos} className="text-2xl font-semibold tracking-tight" />{' '}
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
      <div className="flex gap-3">
        <Button onClick={() => setFolha('guardar')}>Guardar</Button>
        <Button
          variant="outline"
          disabled={guardadoCentavos <= 0}
          onClick={() => setFolha('retirar')}
        >
          Retirar
        </Button>
      </div>
      {movimentos.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 underline">Ver histórico</summary>
          <ul className="divide-y border-y">
            {movimentos.map((m) => (
              <li key={m.id} className="flex min-h-12 items-center gap-3">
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
        <FolhaMeta uid={uid} mes={mes} atual={meta} aoFechar={() => setFolha(null)} />
      )}
      {(folha === 'guardar' || folha === 'retirar') && (
        <FolhaMovimentoDaMeta
          uid={uid}
          hoje={hoje}
          meta={meta}
          retirar={folha === 'retirar'}
          guardadoCentavos={guardadoCentavos}
          aoFechar={() => setFolha(null)}
        />
      )}
    </article>
  )
}
