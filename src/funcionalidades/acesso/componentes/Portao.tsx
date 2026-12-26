import type { ReactNode } from 'react'
import { Carregando } from '@/componentes/Carregando'
import { TelaDeAviso } from '@/componentes/TelaDeAviso'
import { Button } from '@/componentes/ui/button'
import { ContextoDaCasaAtual, casaDaPessoa } from '@/lib/acessos'
import { variaveisFaltando } from '@/lib/firebase'
import { sair, useAcesso, useSessao } from '../api'
import { ContextoUsuario } from '../contexto'
import type { Usuario } from '../esquema'
import { TelaEntrar } from './TelaEntrar'
import { TelaSemAcesso } from './TelaSemAcesso'

/** Nenhuma tela do app aparece antes de passar por aqui. Quem protege os dados são as regras. */
export function Portao({ children }: { children: ReactNode }) {
  if (variaveisFaltando.length > 0) return <TelaConfiguracaoIncompleta />
  return <PortaoComLogin>{children}</PortaoComLogin>
}

function PortaoComLogin({ children }: { children: ReactNode }) {
  const sessao = useSessao()
  if (sessao.estado === 'carregando') return <Carregando />
  if (sessao.estado === 'erro') {
    return (
      <TelaDeAviso titulo="O login não respondeu">
        <p className="text-muted-foreground">Confira a internet e abra a página de novo.</p>
        <Button className="self-start" onClick={() => window.location.reload()}>
          Tentar de novo
        </Button>
      </TelaDeAviso>
    )
  }
  if (sessao.estado === 'fora') return <TelaEntrar />
  return <PortaoComAcesso usuario={sessao.usuario}>{children}</PortaoComAcesso>
}

function PortaoComAcesso({ usuario, children }: { usuario: Usuario; children: ReactNode }) {
  const acesso = useAcesso(usuario)
  if (acesso.data?.estado === 'liberado') {
    const { convite } = acesso.data
    return (
      <ContextoUsuario value={{ ...usuario, convidado: convite !== null }}>
        <ContextoDaCasaAtual value={casaDaPessoa(usuario.uid, convite)}>
          {children}
        </ContextoDaCasaAtual>
      </ContextoUsuario>
    )
  }
  if (acesso.data?.estado === 'negado') return <TelaSemAcesso usuario={usuario} />
  if (acesso.isFetching) return <Carregando />
  if (!navigator.onLine) {
    return (
      <TelaDeAviso titulo="Você está sem internet">
        <p className="text-muted-foreground">
          Seus dados estão guardados. O app volta sozinho quando a conexão voltar.
        </p>
        <Button className="self-start" onClick={() => acesso.refetch()}>
          Tentar de novo
        </Button>
      </TelaDeAviso>
    )
  }
  return (
    <TelaDeAviso titulo="Não consegui falar com o banco">
      <p className="text-muted-foreground">
        O login funcionou, mas os dados não responderam. Confira a internet e tente de novo.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => acesso.refetch()}>Tentar de novo</Button>
        <Button variant="outline" onClick={() => sair()}>
          Sair
        </Button>
      </div>
    </TelaDeAviso>
  )
}

function TelaConfiguracaoIncompleta() {
  return (
    <TelaDeAviso titulo="Falta configurar o Firebase">
      <p className="text-muted-foreground">
        O site foi publicado sem estas variáveis. Defina-as no GitHub (ou no arquivo .env.local) e
        publique de novo.
      </p>
      <ul className="list-disc pl-5">
        {variaveisFaltando.map((nome) => (
          <li key={nome}>
            <code className="break-all">{nome}</code>
          </li>
        ))}
      </ul>
    </TelaDeAviso>
  )
}
