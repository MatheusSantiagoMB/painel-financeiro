import { useState } from 'react'
import { TelaDeAviso } from '@/componentes/TelaDeAviso'
import { Button } from '@/componentes/ui/button'
import { sair } from '../api'
import type { Usuario } from '../esquema'

export function TelaSemAcesso({ usuario }: { usuario: Usuario }) {
  const [copia, setCopia] = useState<'pendente' | 'feita' | 'falhou'>('pendente')

  async function copiar() {
    try {
      await navigator.clipboard.writeText(usuario.uid)
      setCopia('feita')
    } catch {
      setCopia('falhou')
    }
  }

  return (
    <TelaDeAviso titulo="Acesso não liberado">
      <p className="text-muted-foreground">
        Você entrou{usuario.email ? ` como ${usuario.email}` : ''}, mas esta conta não tem convite,
        ou o acesso foi bloqueado. Peça um convite para este e-mail exato a quem já usa o painel e
        abra o site de novo. Se o painel é seu, copie o código abaixo e coloque-o nas regras do
        banco.
      </p>
      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">Código da conta (UID)</h2>
        <code className="rounded-md bg-muted px-3 py-3 break-all select-all">{usuario.uid}</code>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button onClick={copiar}>{copia === 'feita' ? 'Código copiado' : 'Copiar código'}</Button>
        <Button variant="outline" onClick={() => sair()}>
          Sair
        </Button>
      </div>
      {copia === 'falhou' && (
        <p role="alert" className="text-destructive">
          O navegador não deixou copiar. Selecione o código e copie à mão.
        </p>
      )}
    </TelaDeAviso>
  )
}
