import { useState } from 'react'
import { Instalar } from '@/componentes/Instalar'
import { TelaDeAviso } from '@/componentes/TelaDeAviso'
import { Button } from '@/componentes/ui/button'
import { NOME_DO_APP } from '@/lib/app'
import { usarEmuladores } from '@/lib/firebase'
import { entrarComGoogle, entrarComoUsuarioLocal } from '../api'

export function TelaEntrar() {
  const [entrando, setEntrando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function entrar(acao: () => Promise<string | null>) {
    setEntrando(true)
    setErro(null)
    setErro(await acao())
    setEntrando(false)
  }

  return (
    <TelaDeAviso titulo={NOME_DO_APP}>
      <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="-order-1 size-24" />
      <p className="text-lg text-muted-foreground">
        Este painel é de uso pessoal. Entre com a conta Google que tem acesso a ele.
      </p>
      <div className="flex flex-col gap-3">
        <Button size="lg" disabled={entrando} onClick={() => entrar(entrarComGoogle)}>
          {entrando ? 'Entrando…' : 'Entrar com o Google'}
        </Button>
        {usarEmuladores && (
          <Button
            size="lg"
            variant="outline"
            disabled={entrando}
            onClick={() => entrar(entrarComoUsuarioLocal)}
          >
            Entrar como usuário local
          </Button>
        )}
      </div>
      {erro && (
        <p role="alert" className="text-destructive">
          {erro}
        </p>
      )}
      <Instalar comoConvite />
    </TelaDeAviso>
  )
}
