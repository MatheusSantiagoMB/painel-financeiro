import { WifiOff } from 'lucide-react'
import { useConectado } from '@/lib/conexao'

/** Com o app já aberto, avisa antes de a pessoa tentar salvar. */
export function SemInternet() {
  const conectado = useConectado()
  return (
    <div role="status">
      {!conectado && (
        <p className="mb-5 flex items-center gap-3 rounded-2xl bg-aviso px-4 py-3 font-semibold text-destructive">
          <WifiOff aria-hidden="true" className="size-6 shrink-0" />
          Sem conexão. Você pode olhar, mas não salvar.
        </p>
      )}
    </div>
  )
}
