import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '@/componentes/ui/button'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useCategorias, useContas } from '@/funcionalidades/cadastros/api'
import { DestinoNoPainel } from '@/funcionalidades/casa/componentes/DestinoNoPainel'
import { FolhaPessoa } from '@/funcionalidades/casa/componentes/FolhaPessoa'
import { useCasa } from '@/funcionalidades/casa/contexto'
import type { Pessoa } from '@/funcionalidades/casa/esquema'
import { useParteDaCasa } from './-parteDaCasa'

export const Route = createFileRoute('/casa/pessoas')({ component: Pessoas })

function Pessoas() {
  const { eu, pessoas } = useCasa()
  const { uid } = useUsuario()
  const { destino, falha } = useParteDaCasa()
  const contas = (useContas(uid).data ?? []).filter((c) => !c.arquivada && c.tipo !== 'cartao')
  const categorias = (useCategorias(uid).data ?? []).filter(
    (c) => c.tipo === 'saida' && !c.arquivada,
  )
  const [aberta, setAberta] = useState<Pessoa | 'nova' | null>(null)
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <Link to="/casa" className="flex min-h-11 items-center self-start underline">
        Voltar para a casa
      </Link>
      <h1 className="-mt-4 text-3xl font-semibold tracking-tight">Pessoas da casa</h1>
      <p className="max-w-prose text-muted-foreground">
        Quem está aqui lança e vê as despesas da casa, as faturas divididas e a caixinha. O painel
        individual de cada um continua fechado para os outros.
      </p>
      <ul>
        {pessoas.map((p) => {
          const papeis = [
            p.administra && 'convida pessoas',
            p.lanca && 'cuida das faturas',
            !p.ativa && 'sem acesso',
          ].filter(Boolean)
          return (
            <li key={p.pessoaId} className="flex min-h-16 items-center gap-4 border-b py-2">
              <span className="min-w-0 flex-1">
                <span className="font-semibold">{p.nome}</span>
                {p.pessoaId === eu.pessoaId && (
                  <span className="text-muted-foreground"> (você)</span>
                )}
                <span className="block text-sm break-all text-muted-foreground">{p.email}</span>
                {papeis.length > 0 && <span className="block text-sm">{papeis.join(', ')}</span>}
              </span>
              {eu.administra && (
                <Button
                  variant="outline"
                  aria-label={`Editar ${p.nome}`}
                  onClick={() => setAberta(p)}
                >
                  Editar
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      {eu.administra && (
        <Button className="self-start" onClick={() => setAberta('nova')}>
          Convidar pessoa
        </Button>
      )}
      {destino !== undefined && (
        <DestinoNoPainel
          uid={uid}
          destino={destino}
          contas={contas}
          categorias={categorias}
          falha={falha?.error ?? null}
          aoTentar={() => falha?.refetch()}
        />
      )}
      {aberta && (
        <FolhaPessoa
          pessoas={pessoas}
          pessoa={aberta === 'nova' ? undefined : aberta}
          aoFechar={() => setAberta(null)}
        />
      )}
    </div>
  )
}
