import { useState } from 'react'
import { EstadoVazio } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import type { Pessoa } from '../esquema'
import { FolhaPessoa } from './FolhaPessoa'

interface Props {
  pessoas: Pessoa[]
  usuario: { nome: string | null; email: string | null }
}

/** Só quem criou o painel chega aqui sem fazer parte da casa: os outros já entram convidados. */
export function ComecarCasa({ pessoas, usuario }: Props) {
  const [aberta, setAberta] = useState(false)
  const email = usuario.email?.toLowerCase()
  return (
    <div>
      {email ? (
        <EstadoVazio acao={<Button onClick={() => setAberta(true)}>Começar a área da casa</Button>}>
          Quem mora com você lança as despesas da casa e diz quem paga cada uma. A sua parte entra
          sozinha no seu painel, que continua só seu.
        </EstadoVazio>
      ) : (
        <p className="py-6 text-lg text-muted-foreground">
          A área da casa precisa do e-mail da conta Google, e esta conta não informou nenhum.
        </p>
      )}
      {aberta && email && (
        <FolhaPessoa
          pessoas={pessoas}
          primeira={{ nome: usuario.nome?.split(' ')[0] ?? '', email }}
          aoFechar={() => setAberta(false)}
        />
      )}
    </div>
  )
}
