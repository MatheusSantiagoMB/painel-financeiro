import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '@/componentes/ui/button'
import { sair } from '@/funcionalidades/acesso/api'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { acharEu, usePessoas } from '@/funcionalidades/casa/api'
import { instalar, useInstalacao } from '@/lib/instalar'
import { mudarTema, type Tema, useTema } from '@/lib/tema'

export const Route = createFileRoute('/configuracoes')({ component: Configuracoes })

const TEMAS: { valor: Tema; nome: string }[] = [
  { valor: 'claro', nome: 'Claro' },
  { valor: 'escuro', nome: 'Escuro' },
  { valor: 'sistema', nome: 'Igual ao aparelho' },
]

function Configuracoes() {
  const tema = useTema()
  const usuario = useUsuario()
  const pessoas = usePessoas()
  const eu = acharEu(pessoas.data, usuario.email)
  // Sem convite e sem ter sido chamado por outra pessoa: é o dono do app.
  const convida = !usuario.convidado && pessoas.data !== undefined && (!eu || eu.administra)
  const [saiuComErro, setSaiuComErro] = useState(false)

  return (
    <div className="flex max-w-prose flex-col gap-10">
      <h1 className="text-3xl font-semibold tracking-tight">Configurações</h1>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-lg font-semibold">Tema</legend>
        {TEMAS.map(({ valor, nome }) => (
          <label key={valor} className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              type="radio"
              name="tema"
              value={valor}
              checked={tema === valor}
              onChange={() => mudarTema(valor)}
              className="size-5 accent-ring"
            />
            {nome}
          </label>
        ))}
      </fieldset>

      <Instalar />

      <section aria-labelledby="titulo-contas" className="flex flex-col items-start gap-3">
        <h2 id="titulo-contas" className="text-lg font-semibold">
          Contas e cartões
        </h2>
        <p className="text-muted-foreground">Onde está o seu dinheiro e quanto há em cada uma.</p>
        <Button asChild variant="outline">
          <Link to="/contas">Abrir contas</Link>
        </Button>
      </section>

      <section aria-labelledby="titulo-categorias" className="flex flex-col items-start gap-3">
        <h2 id="titulo-categorias" className="text-lg font-semibold">
          Categorias
        </h2>
        <p className="text-muted-foreground">Nomes, ícones e cores dos seus gastos e entradas.</p>
        <Button asChild variant="outline">
          <Link to="/categorias">Abrir categorias</Link>
        </Button>
      </section>

      <section aria-labelledby="titulo-dados" className="flex flex-col items-start gap-3">
        <h2 id="titulo-dados" className="text-lg font-semibold">
          Dados
        </h2>
        <p className="text-muted-foreground">
          Traga a fatura ou o extrato do banco, guarde uma cópia de tudo ou recomece do zero.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline">
            <Link to="/importar">Trazer do banco</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/dados">Seus dados</Link>
          </Button>
        </div>
      </section>

      <section aria-labelledby="titulo-mais" className="flex flex-col items-start gap-3">
        <h2 id="titulo-mais" className="text-lg font-semibold">
          Análises
        </h2>
        <p className="text-muted-foreground">Para olhar com calma, fora do dia a dia.</p>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline">
            <Link to="/graficos">Gráficos</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/patrimonio">Patrimônio</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/plano">Teto e outras metas</Link>
          </Button>
        </div>
      </section>

      {convida && (
        <section aria-labelledby="titulo-acessos" className="flex flex-col items-start gap-3">
          <h2 id="titulo-acessos" className="text-lg font-semibold">
            Quem usa o app
          </h2>
          <p className="text-muted-foreground">
            Convide quem não é da sua casa, ou bloqueie o acesso de alguém.
          </p>
          <Button asChild variant="outline">
            <Link to="/acessos">Abrir convites</Link>
          </Button>
        </section>
      )}

      <section aria-labelledby="titulo-conta" className="flex flex-col items-start gap-3">
        <h2 id="titulo-conta" className="text-lg font-semibold">
          Conta
        </h2>
        <p className="text-muted-foreground">
          Você entrou como <span className="break-all">{usuario.email ?? usuario.nome}</span>.
        </p>
        <Button variant="outline" onClick={() => sair().catch(() => setSaiuComErro(true))}>
          Sair
        </Button>
        {saiuComErro && (
          <p role="alert" className="text-destructive">
            Não foi possível sair. Tente de novo.
          </p>
        )}
      </section>
    </div>
  )
}

function Instalar() {
  const situacao = useInstalacao()
  if (situacao === 'instalado') return null

  return (
    <section aria-labelledby="titulo-instalar" className="flex flex-col items-start gap-3">
      <h2 id="titulo-instalar" className="text-lg font-semibold">
        Instalar no celular
      </h2>
      <p className="text-muted-foreground">
        O app ganha um ícone na tela inicial e abre em tela cheia. Precisa de internet para mostrar
        e guardar seus dados.
      </p>
      {situacao === 'pronto' ? (
        <Button onClick={() => void instalar()}>Instalar aplicativo</Button>
      ) : (
        <ul className="flex list-disc flex-col gap-2 pl-5">
          <li>
            <strong>Android:</strong> no Chrome, toque no menu de três pontos e em “Adicionar à tela
            inicial” ou “Instalar app”.
          </li>
          <li>
            <strong>iPhone:</strong> no Safari, toque em Compartilhar e em “Adicionar à Tela de
            Início”.
          </li>
        </ul>
      )}
    </section>
  )
}
