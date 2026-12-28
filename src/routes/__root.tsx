import {
  createRootRoute,
  type ErrorComponentProps,
  Link,
  Outlet,
  useLocation,
  useNavigate,
  useSearch,
} from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Avisos } from '@/componentes/Avisos'
import { Carregando } from '@/componentes/Carregando'
import { Casca } from '@/componentes/Casca'
import { EstadoErro } from '@/componentes/Estados'
import { TelaDeAviso } from '@/componentes/TelaDeAviso'
import { Button } from '@/componentes/ui/button'
import { Portao } from '@/funcionalidades/acesso/componentes/Portao'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useCategorias, useContas } from '@/funcionalidades/cadastros/api'
import { PrimeiroAcesso } from '@/funcionalidades/cadastros/componentes/PrimeiroAcesso'
import type { Conta } from '@/funcionalidades/cadastros/esquema'
import { FolhaLancamento } from '@/funcionalidades/lancamentos/componentes/FolhaLancamento'
import { useFixos, useLancarFixos } from '@/funcionalidades/plano/api'
import { dataDeHoje } from '@/lib/agora'
import { vigiarVersao } from '@/lib/versao'
import { useDono } from './-dono'
import { useParteDaCasa } from './-parteDaCasa'

export const Route = createRootRoute({
  component: Raiz,
  errorComponent: Erro,
  notFoundComponent: NaoEncontrada,
})

function Raiz() {
  return (
    <Portao>
      <App />
      <Avisos />
    </Portao>
  )
}

/** Contas e categorias são poucas e todas as telas usam: carregam uma vez, antes de abrir. */
function App() {
  const { uid } = useUsuario()
  const contas = useContas(uid)
  const categorias = useCategorias(uid)
  const [lancando, setLancando] = useState(false)
  const { pathname } = useLocation()
  const navegar = useNavigate()
  // Os botões do Início e os atalhos do ícone instalado abrem o app já anotando.
  const { anotar } = useSearch({ strict: false })
  const dono = useDono(uid)
  const { eu, falha } = useParteDaCasa()
  useEffect(() => {
    if (falha)
      toast.error('Sua parte das despesas da casa não entrou no painel. Abra o app de novo.')
  }, [falha])
  useFixosVencidos(uid, contas.data)
  useEffect(
    () =>
      vigiarVersao(() =>
        toast('Saiu uma versão nova do app', {
          id: 'versao',
          action: { label: 'Atualizar', onClick: () => window.location.reload() },
          duration: Number.POSITIVE_INFINITY,
        }),
      ),
    [],
  )

  if (!contas.data || !categorias.data) {
    const erro = contas.error ?? categorias.error
    if (!erro) return <Carregando />
    return (
      <TelaDeAviso titulo="Não consegui abrir seus dados">
        <EstadoErro
          erro={erro}
          aoTentar={() => {
            contas.refetch()
            categorias.refetch()
          }}
        />
      </TelaDeAviso>
    )
  }
  const semConta = contas.data.length === 0
  // Quem foi convidado pode usar a casa sem criar conta, mas abre no próprio painel, como todos.
  const soCasa = semConta && eu !== undefined
  if (
    semConta &&
    !['/casa', '/configuracoes', '/dados', '/acessos'].some((inicio) => pathname.startsWith(inicio))
  ) {
    return (
      <PrimeiroAcesso
        uid={uid}
        alternativa={
          <>
            <Button asChild variant="outline" size="lg">
              <Link to="/dados">Trazer dados de um arquivo</Link>
            </Button>
            {eu && (
              <Button asChild variant="outline" size="lg">
                <Link to="/casa">Ir para as despesas da casa</Link>
              </Button>
            )}
          </>
        }
      />
    )
  }

  return (
    <Casca
      soCasa={soCasa}
      aoLancar={() => {
        if (soCasa || (eu && pathname === '/casa')) navegar({ to: '/casa', search: { nova: true } })
        else if (semConta) navegar({ to: '/lancamentos' })
        else setLancando(true)
      }}
    >
      <Outlet />
      {(lancando || anotar) && (
        <FolhaLancamento
          uid={uid}
          hoje={dataDeHoje()}
          contas={contas.data}
          categorias={categorias.data}
          dono={dono}
          {...(anotar && { tipoInicial: anotar })}
          aoFechar={() => {
            setLancando(false)
            if (anotar) navegar({ to: '/', search: ({ mes }) => ({ mes }), replace: true })
          }}
        />
      )}
    </Casca>
  )
}

/** Também ao abrir: salário e contas do mês que venceram desde a última visita. */
function useFixosVencidos(uid: string, contas: Conta[] | undefined) {
  const fixos = useFixos(uid)
  const lancados = useLancarFixos(uid, fixos.data, dataDeHoje(), contas)
  const isError = lancados.isError || (fixos.isError && !fixos.data)
  useEffect(() => {
    if (isError)
      toast.error('Nem todos os fixos do mês foram lançados. Abra o app de novo para tentar.')
  }, [isError])
}

function Erro({ reset }: ErrorComponentProps) {
  return (
    <TelaDeAviso titulo="Esta tela falhou">
      <p className="text-muted-foreground">Seus dados não foram alterados. Abra a tela de novo.</p>
      <Button className="self-start" onClick={reset}>
        Tentar de novo
      </Button>
    </TelaDeAviso>
  )
}

function NaoEncontrada() {
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="text-3xl font-semibold tracking-tight">Página não encontrada</h1>
      <p className="text-muted-foreground">O endereço não corresponde a nenhuma tela do app.</p>
      <Button asChild>
        <Link to="/">Ir para o início</Link>
      </Button>
    </div>
  )
}
