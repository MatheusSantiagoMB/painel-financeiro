import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { toast } from 'sonner'
import { EstadoCarregando, EstadoErro } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { useAcessos, useBloquear } from '@/funcionalidades/acesso/api'
import { FolhaConvite } from '@/funcionalidades/acesso/componentes/FolhaConvite'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { type Acesso, CASA_DO_DONO } from '@/lib/acessos'
import { mensagemDoErro } from '@/lib/erros'

export const Route = createFileRoute('/acessos')({ component: Acessos })

function ondeEsta({ casaId, ativo }: Acesso) {
  if (!ativo) return 'Bloqueada: não entra no app'
  if (casaId === CASA_DO_DONO) return 'Painel individual e a sua casa'
  return casaId ? 'Painel individual e a casa da família dela' : 'Só o painel individual'
}

/** Só o dono do app chega aqui pelo menu. Para os outros, as regras negam a leitura. */
function Acessos() {
  const { email } = useUsuario()
  const acessos = useAcessos()
  const bloquear = useBloquear()
  const [convidando, setConvidando] = useState(false)
  const [confirmando, setConfirmando] = useState<string | null>(null)

  async function mudar({ id, nome, ativo }: Acesso) {
    if (ativo && confirmando !== id) {
      setConfirmando(id)
      return
    }
    try {
      await bloquear.mutateAsync({ id, ativo: !ativo })
      setConfirmando(null)
      toast.success(ativo ? `${nome} não entra mais no app` : `${nome} voltou a ter acesso`)
    } catch (erro) {
      toast.error(mensagemDoErro(erro))
    }
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <Link to="/configuracoes" className="flex min-h-11 items-center self-start underline">
        Voltar para Configurações
      </Link>
      <h1 className="-mt-4 text-3xl font-semibold tracking-tight">Quem usa o app</h1>
      <p className="max-w-prose text-muted-foreground">
        Cada pessoa tem o próprio painel e só vê a casa de que faz parte. Para incluir alguém na sua
        casa, convide em Despesas, Da casa.
      </p>
      {acessos.data ? (
        acessos.data.length === 0 ? (
          <p className="text-muted-foreground">Você ainda não convidou ninguém.</p>
        ) : (
          <ul>
            {acessos.data.map((acesso) => (
              <li key={acesso.id} className="flex flex-col gap-2 border-b py-3">
                <div className="flex min-h-11 items-center gap-4">
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold break-words">{acesso.nome}</span>
                    <span className="block text-sm break-all text-muted-foreground">
                      {acesso.email}
                    </span>
                    <span className="block text-sm">{ondeEsta(acesso)}</span>
                  </span>
                  <Button
                    variant={confirmando === acesso.id ? 'destructive' : 'outline'}
                    disabled={bloquear.isPending}
                    aria-label={`${acesso.ativo ? (confirmando === acesso.id ? 'Confirmar o bloqueio de' : 'Bloquear') : 'Liberar'} ${acesso.nome}`}
                    onClick={() => mudar(acesso)}
                  >
                    {!acesso.ativo
                      ? 'Liberar'
                      : confirmando === acesso.id
                        ? 'Confirmar'
                        : 'Bloquear'}
                  </Button>
                </div>
                {confirmando === acesso.id && (
                  <p>
                    {acesso.nome} deixa de abrir o painel e a casa. Nada é apagado: liberando, tudo
                    volta.
                  </p>
                )}
              </li>
            ))}
          </ul>
        )
      ) : acessos.isError ? (
        <EstadoErro erro={acessos.error} aoTentar={() => acessos.refetch()} />
      ) : (
        <EstadoCarregando oQue="os convites" />
      )}
      <Button className="self-start" onClick={() => setConvidando(true)}>
        Convidar para o app
      </Button>
      {convidando && <FolhaConvite meuEmail={email} aoFechar={() => setConvidando(false)} />}
    </div>
  )
}
