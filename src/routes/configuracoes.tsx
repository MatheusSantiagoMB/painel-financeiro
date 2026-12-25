import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '@/componentes/ui/button'
import { sair } from '@/funcionalidades/acesso/api'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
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
  const [saiuComErro, setSaiuComErro] = useState(false)

  return (
    <div className="flex max-w-prose flex-col gap-10">
      <h1 className="text-3xl font-bold">Configurações</h1>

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

      <section aria-labelledby="titulo-categorias" className="flex flex-col items-start gap-3">
        <h2 id="titulo-categorias" className="text-lg font-semibold">
          Categorias
        </h2>
        <p className="text-muted-foreground">Nomes, ícones e cores dos seus gastos e entradas.</p>
        <Button asChild variant="outline">
          <Link to="/categorias">Abrir categorias</Link>
        </Button>
      </section>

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
