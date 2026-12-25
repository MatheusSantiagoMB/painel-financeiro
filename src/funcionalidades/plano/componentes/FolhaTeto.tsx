import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { Campo } from '@/componentes/Campo'
import { ErroAoSalvar } from '@/componentes/Estados'
import { Folha } from '@/componentes/Folha'
import { Button } from '@/componentes/ui/button'
import { Input } from '@/componentes/ui/input'
import { centavosParaCampo } from '@/dominio/dinheiro'
import { useSalvarTeto } from '../api'
import { type DadosTeto, formularioTeto, type Teto } from '../esquema'

/** Costumam ser contas do mês, não escolhas do dia a dia. A pessoa muda na própria folha. */
const FORA_NO_COMECO = ['moradia', 'contas-da-casa', 'saude', 'educacao']

interface Props {
  uid: string
  mes: string
  teto: Teto | null
  /** Só as de saída, inclusive arquivadas: elas podem ter gasto neste mês. */
  categorias: { id: string; nome: string }[]
  aoFechar: () => void
}

export function FolhaTeto({ uid, mes, teto, categorias, aoFechar }: Props) {
  const salvar = useSalvarTeto(uid)
  const [erro, setErro] = useState<unknown>(null)
  const fora = teto?.categoriasFora ?? FORA_NO_COMECO
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof formularioTeto>, unknown, DadosTeto>({
    resolver: zodResolver(formularioTeto),
    defaultValues: {
      limite: teto ? centavosParaCampo(teto.limiteCentavos) : '',
      contam: categorias.filter((c) => !fora.includes(c.id)).map((c) => c.id),
    },
  })

  async function aoEnviar({ limite, contam }: DadosTeto) {
    setErro(null)
    try {
      await salvar.mutateAsync({
        mes,
        limiteCentavos: limite,
        categoriasFora: categorias.filter((c) => !contam.includes(c.id)).map((c) => c.id),
      })
      toast.success('Teto salvo')
      aoFechar()
    } catch (falha) {
      setErro(falha)
    }
  }

  return (
    <Folha
      titulo="Teto de gastos variáveis"
      aoFechar={aoFechar}
      ocupada={isSubmitting}
      aoAbrir={() => setFocus('limite')}
    >
      <form onSubmit={handleSubmit(aoEnviar)} noValidate className="flex flex-col gap-4">
        <Campo
          rotulo="Teto por mês (R$)"
          ajuda="Vale deste mês em diante. Os meses passados não mudam."
          erro={errors.limite?.message}
        >
          {(controle) => (
            <Input
              {...controle}
              {...register('limite')}
              inputMode="decimal"
              placeholder="0,00"
              autoComplete="off"
              className="h-14 text-2xl font-semibold tabular-nums"
            />
          )}
        </Campo>
        <fieldset>
          <legend className="text-sm font-semibold">Categorias que gastam o teto</legend>
          <p className="mb-2 text-sm text-muted-foreground">
            Gastos fixos e a sua parte da casa já ficam de fora.
          </p>
          <div className="grid sm:grid-cols-2">
            {categorias.map((c) => (
              <label key={c.id} className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  value={c.id}
                  className="size-5 shrink-0 accent-ring"
                  {...register('contam')}
                />
                {c.nome}
              </label>
            ))}
          </div>
        </fieldset>
        <ErroAoSalvar erro={erro} />
        <Button type="submit" size="lg" className="text-base" disabled={isSubmitting}>
          {isSubmitting ? 'Salvando…' : 'Salvar teto'}
        </Button>
      </form>
    </Folha>
  )
}
