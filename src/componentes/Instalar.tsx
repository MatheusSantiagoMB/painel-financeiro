import { EllipsisVertical, Share, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { Button } from '@/componentes/ui/button'
import { instalar, useInstalacao } from '@/lib/instalar'
import { criarPreferencia, usePreferencia } from '@/lib/preferencia'
import { Figura } from './Figura'

const convite = criarPreferencia(
  'conviteDeInstalar',
  z.enum(['mostrar', 'dispensado']).catch('mostrar'),
)

const ehIphone = /iPhone|iPad|iPod/.test(navigator.userAgent)
const ehAndroid = /Android/.test(navigator.userAgent)

interface Props {
  /** No Início e na entrada: só no celular, e some se a pessoa dispensar. */
  comoConvite?: boolean
}

export function Instalar({ comoConvite = false }: Props) {
  const situacao = useInstalacao()
  // No convite, os passos só aparecem se a pessoa quiser.
  const [aberto, setAberto] = useState(!comoConvite)
  const dispensado = usePreferencia(convite) === 'dispensado'
  if (situacao === 'instalado') return null
  if (comoConvite && (dispensado || !(ehIphone || ehAndroid))) return null

  return (
    <section
      aria-labelledby="titulo-instalar"
      className="flex flex-col gap-4 rounded-3xl border bg-card p-5"
    >
      <div className="flex items-center gap-4">
        <Figura Icone={Smartphone} cor="petroleo" grande />
        <div className="min-w-0 flex-1">
          <h2 id="titulo-instalar" className="text-lg leading-snug font-semibold">
            Instalar no celular
          </h2>
          <p className="text-muted-foreground">O painel vira um aplicativo na sua tela inicial.</p>
        </div>
      </div>
      {situacao === 'manual' && aberto && (
        <>
          {!ehAndroid && (
            <Passos
              nome="iPhone"
              passos={[
                <>
                  Abra este site no Safari e toque em Compartilhar <Share className={SINAL} />
                </>,
                'Toque em “Adicionar à Tela de Início”',
                'Toque em “Adicionar”',
              ]}
            />
          )}
          {!ehIphone && (
            <Passos
              nome="Android"
              passos={[
                <>
                  No Chrome, toque nos três pontinhos <EllipsisVertical className={SINAL} />
                </>,
                'Toque em “Adicionar à tela inicial” ou “Instalar app”',
                'Toque em “Instalar”',
              ]}
            />
          )}
        </>
      )}
      <div className="flex flex-wrap gap-3 empty:hidden">
        {situacao === 'pronto' && (
          <Button onClick={() => void instalar()}>Instalar aplicativo</Button>
        )}
        {situacao === 'manual' && !aberto && (
          <Button onClick={() => setAberto(true)}>Ver como</Button>
        )}
        {comoConvite && (
          <Button variant="outline" onClick={() => convite.mudar('dispensado')}>
            Agora não
          </Button>
        )}
      </div>
    </section>
  )
}

const SINAL = 'inline size-5 align-text-bottom'

function Passos({ nome, passos }: { nome: string; passos: React.ReactNode[] }) {
  return (
    <div>
      <h3 className="font-semibold">No {nome}</h3>
      <ol className="mt-1 flex list-decimal flex-col gap-1.5 pl-6">
        {passos.map((passo, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a lista é fixa e a ordem é o conteúdo.
          <li key={i}>{passo}</li>
        ))}
      </ol>
    </div>
  )
}
