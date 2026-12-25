import type { ReactNode } from 'react'
import { Button } from '@/componentes/ui/button'
import { ehFaltaDeConexao, mensagemDoErro } from '@/lib/erros'

export function EstadoCarregando({ oQue }: { oQue: string }) {
  return (
    <div role="status" className="flex flex-col gap-3 py-2">
      <span className="sr-only">Carregando {oQue}</span>
      {['w-full', 'w-5/6', 'w-2/3'].map((largura) => (
        <div key={largura} className={`h-12 animate-pulse rounded-lg bg-muted ${largura}`} />
      ))}
    </div>
  )
}

export function EstadoErro({ erro, aoTentar }: { erro: unknown; aoTentar: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 py-4">
      <p>{mensagemDoErro(erro)}</p>
      <Button variant="outline" onClick={aoTentar}>
        Tentar de novo
      </Button>
    </div>
  )
}

export function EstadoVazio({ children, acao }: { children: ReactNode; acao: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 py-6">
      <p className="max-w-prose text-lg text-muted-foreground">{children}</p>
      {acao}
    </div>
  )
}

export function ErroAoSalvar({ erro }: { erro: unknown }) {
  if (!erro) return null
  return (
    <p role="alert" className="text-destructive">
      {ehFaltaDeConexao(erro)
        ? 'Não consegui confirmar se foi salvo. Confira a internet e tente de novo: não vai duplicar.'
        : `Não foi salvo. ${mensagemDoErro(erro)}`}
    </p>
  )
}

/** A releitura falhou, mas há dados na tela. Eles ficam, com o aviso. */
export function Desatualizado({ aoTentar }: { aoTentar: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3">
      <p className="text-destructive">Estes valores podem estar desatualizados.</p>
      <Button variant="outline" onClick={aoTentar}>
        Tentar de novo
      </Button>
    </div>
  )
}
