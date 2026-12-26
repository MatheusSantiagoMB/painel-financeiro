import {
  createRootRoute,
  type ErrorComponentProps,
  Link,
  Outlet,
  useLocation,
  useNavigate,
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
import {
  acharEu,
  useDestino,
  useFaturas,
  useLevarAoPainel,
  usePessoas,
} from '@/funcionalidades/casa/api'
import { FolhaLancamento } from '@/funcionalidades/lancamentos/componentes/FolhaLancamento'
import { useFixos, useLancarFixos } from '@/funcionalidades/plano/api'
import { dataDeHoje } from '@/lib/agora'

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
  const { uid, email } = useUsuario()
  const contas = useContas(uid)
  const categorias = useCategorias(uid)
  const [lancando, setLancando] = useState(false)
  const { pathname } = useLocation()
  const navegar = useNavigate()
  const eu = acharEu(usePessoas().data, email)
  useParteDaCasa(uid, eu?.pessoaId)
  useFixosVencidos(uid, contas.data)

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
  // Quem só divide a fatura usa a casa sem precisar criar uma conta.
  if (
    semConta &&
    !['/casa', '/configuracoes', '/dados'].some((inicio) => pathname.startsWith(inicio))
  ) {
    return (
      <PrimeiroAcesso
        uid={uid}
        alternativa={
          <>
            <Button asChild variant="outline" size="lg" className="text-base">
              <Link to="/dados">Trazer dados de um arquivo</Link>
            </Button>
            {eu && (
              <Button asChild variant="outline" size="lg" className="text-base">
                <Link to="/casa">Ir só para a área da casa</Link>
              </Button>
            )}
          </>
        }
      />
    )
  }

  return (
    <Casca aoLancar={() => (semConta ? navegar({ to: '/lancamentos' }) : setLancando(true))}>
      <Outlet />
      {lancando && (
        <FolhaLancamento
          uid={uid}
          hoje={dataDeHoje()}
          contas={contas.data}
          categorias={categorias.data}
          aoFechar={() => setLancando(false)}
        />
      )}
    </Casca>
  )
}

/** Ao abrir o app, em qualquer tela, a parte da pessoa nas faturas concluídas entra no painel. */
function useParteDaCasa(uid: string, pessoaId: string | undefined) {
  const faturas = useFaturas(pessoaId !== undefined)
  const destino = useDestino(uid)
  const { isError } = useLevarAoPainel({
    uid,
    hoje: dataDeHoje(),
    pessoaId,
    faturas: faturas.data,
    destino: destino.data,
  })
  useEffect(() => {
    if (isError)
      toast.error('Sua parte da fatura não entrou no painel. Abra Casa para tentar de novo.')
  }, [isError])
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
