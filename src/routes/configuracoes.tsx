import { createFileRoute } from '@tanstack/react-router'
import {
  Archive,
  ChartColumn,
  FileUp,
  Gem,
  Landmark,
  type LucideIcon,
  Moon,
  Smartphone,
  Sun,
  Tag,
  Target,
  Users,
} from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import { Escolha } from '@/componentes/Escolha'
import { Instalar } from '@/componentes/Instalar'
import { LinhaDeMenu } from '@/componentes/LinhaDeMenu'
import { Button } from '@/componentes/ui/button'
import { sair } from '@/funcionalidades/acesso/api'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { acharEu, usePessoas } from '@/funcionalidades/casa/api'
import { mudarTema, type Tema, useTema } from '@/lib/tema'
import { mudarTexto, type TamanhoDoTexto, useTexto } from '@/lib/texto'

export const Route = createFileRoute('/configuracoes')({ component: Configuracoes })

const TEMAS: { valor: Tema; nome: string; Icone: LucideIcon }[] = [
  { valor: 'claro', nome: 'Claro', Icone: Sun },
  { valor: 'escuro', nome: 'Escuro', Icone: Moon },
  { valor: 'sistema', nome: 'Automático', Icone: Smartphone },
]
const TEXTOS: { valor: TamanhoDoTexto; nome: string }[] = [
  { valor: 'normal', nome: 'Normal' },
  { valor: 'grande', nome: 'Grande' },
  { valor: 'enorme', nome: 'Muito grande' },
]

function Configuracoes() {
  const tema = useTema()
  const texto = useTexto()
  const usuario = useUsuario()
  const pessoas = usePessoas()
  const eu = acharEu(pessoas.data, usuario.email)
  // Sem convite e sem ter sido chamado por outra pessoa: é o dono do app.
  const convida = !usuario.convidado && pessoas.data !== undefined && (!eu || eu.administra)
  const [saiuComErro, setSaiuComErro] = useState(false)

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <h1 className="text-3xl font-semibold tracking-tight">Configurações</h1>

      <section aria-labelledby="titulo-aparencia" className="flex flex-col gap-3">
        <h2 id="titulo-aparencia" className="text-lg font-semibold">
          Tamanho do texto
        </h2>
        <Escolha
          legenda="Tamanho do texto"
          marcada={texto}
          registro={{
            name: 'texto',
            onChange: async (evento) => mudarTexto(evento.target.value),
          }}
          opcoes={TEXTOS}
        />
        <h2 className="mt-3 text-lg font-semibold">Cores</h2>
        <Escolha
          legenda="Cores"
          marcada={tema}
          registro={{ name: 'tema', onChange: async (evento) => mudarTema(evento.target.value) }}
          opcoes={TEMAS}
        />
      </section>

      <Instalar />

      <Grupo titulo="Seu dinheiro">
        <LinhaDeMenu
          para="/contas"
          Icone={Landmark}
          cor="azul"
          titulo="Contas e cartões"
          apoio="Onde está o seu dinheiro"
        />
        <LinhaDeMenu
          para="/categorias"
          Icone={Tag}
          cor="laranja"
          titulo="Categorias"
          apoio="Nomes, desenhos e cores"
        />
        <LinhaDeMenu
          para="/plano"
          Icone={Target}
          cor="verde"
          titulo="Teto e outras metas"
          apoio="Quanto quer gastar e juntar"
        />
      </Grupo>

      <Grupo titulo="Para olhar com calma">
        <LinhaDeMenu
          para="/graficos"
          Icone={ChartColumn}
          cor="roxo"
          titulo="Gráficos"
          apoio="Para onde foi o dinheiro"
        />
        <LinhaDeMenu
          para="/patrimonio"
          Icone={Gem}
          cor="petroleo"
          titulo="Patrimônio"
          apoio="Tudo o que você tem"
        />
      </Grupo>

      <Grupo titulo="Dados">
        <LinhaDeMenu
          para="/importar"
          Icone={FileUp}
          cor="ocre"
          titulo="Trazer do banco"
          apoio="Fatura ou extrato em arquivo"
        />
        <LinhaDeMenu
          para="/dados"
          Icone={Archive}
          cor="cinza"
          titulo="Seus dados"
          apoio="Guardar uma cópia ou recomeçar"
        />
        {convida && (
          <LinhaDeMenu
            para="/acessos"
            Icone={Users}
            cor="rosa"
            titulo="Quem usa o app"
            apoio="Convidar ou bloquear alguém"
          />
        )}
      </Grupo>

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

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-lg font-semibold">
        {titulo}
      </h2>
      <div className="divide-y overflow-hidden rounded-3xl border bg-card">{children}</div>
    </section>
  )
}
