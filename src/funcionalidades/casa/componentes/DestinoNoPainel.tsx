import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { Campo } from '@/componentes/Campo'
import { ErroAoSalvar, EstadoErro } from '@/componentes/Estados'
import { Button } from '@/componentes/ui/button'
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select'
import { useSalvarDestino } from '../api'
import { type DadosDestino, type Destino, formularioDestino } from '../esquema'

interface Opcao {
  id: string
  nome: string
}

interface Props {
  uid: string
  destino: Destino | null
  contas: Opcao[]
  categorias: Opcao[]
  /** Falha ao levar uma parte já concluída para o painel. */
  falha: unknown
  aoTentar: () => void
}

/** Pergunta uma vez por onde sai a parte da pessoa. Depois disso, tudo entra sozinho. */
export function DestinoNoPainel(props: Props) {
  const { uid, destino, contas, categorias, falha, aoTentar } = props
  const [mudando, setMudando] = useState(false)
  const nome = (lista: Opcao[], id: string) => lista.find((o) => o.id === id)?.nome
  const nomeDaConta = destino && nome(contas, destino.contaId)

  return (
    <section aria-labelledby="titulo-destino" className="flex flex-col items-start gap-3">
      <h2 id="titulo-destino" className="text-lg font-semibold">
        No meu painel
      </h2>
      {destino && !mudando ? (
        <>
          <p className="max-w-prose text-muted-foreground">
            Quando a fatura é concluída, sua parte entra sozinha como gasto em{' '}
            {nomeDaConta ?? 'uma conta arquivada'}, categoria{' '}
            {nome(categorias, destino.categoriaId) ?? 'arquivada'}, na data do vencimento. Ao pagar
            sua parte, não lance de novo.
          </p>
          <Button variant="outline" onClick={() => setMudando(true)}>
            Mudar conta ou categoria
          </Button>
        </>
      ) : contas.length === 0 ? (
        <p className="max-w-prose text-muted-foreground">
          Para sua parte virar gasto no seu painel individual, crie uma conta em Contas. Se você só
          usa a área da casa, não precisa fazer nada.
        </p>
      ) : (
        <Formulario
          uid={uid}
          destino={destino}
          contas={contas}
          categorias={categorias}
          aoSalvar={() => setMudando(false)}
        />
      )}
      {falha !== null && (
        <div>
          <p>Sua parte ainda não entrou no painel.</p>
          <EstadoErro erro={falha} aoTentar={aoTentar} />
        </div>
      )}
    </section>
  )
}

function Formulario(props: Omit<Props, 'falha' | 'aoTentar'> & { aoSalvar: () => void }) {
  const { uid, destino, contas, categorias, aoSalvar } = props
  const [erro, setErro] = useState<unknown>(null)
  const salvar = useSalvarDestino(uid)
  const existe = (lista: Opcao[], id: string | undefined) => lista.some((o) => o.id === id)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof formularioDestino>, unknown, DadosDestino>({
    resolver: zodResolver(formularioDestino),
    defaultValues: {
      contaId: existe(contas, destino?.contaId) ? destino?.contaId : (contas[0]?.id ?? ''),
      categoriaId: existe(categorias, destino?.categoriaId)
        ? destino?.categoriaId
        : existe(categorias, 'moradia')
          ? 'moradia'
          : '',
    },
  })

  async function aoEnviar(dados: DadosDestino) {
    setErro(null)
    try {
      await salvar.mutateAsync(dados)
      toast.success('Pronto. Sua parte vai entrar sozinha.')
      aoSalvar()
    } catch (falha) {
      setErro(falha)
    }
  }

  return (
    <form
      onSubmit={handleSubmit(aoEnviar)}
      noValidate
      className="flex w-full max-w-lg flex-col gap-4"
    >
      <p className="text-muted-foreground">
        Escolha uma vez por onde sai a sua parte das faturas. Ela entra sozinha como gasto no seu
        painel, que só você vê.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Conta" erro={errors.contaId?.message}>
          {(controle) => (
            <NativeSelect {...controle} {...register('contaId')}>
              {contas.map((c) => (
                <NativeSelectOption key={c.id} value={c.id}>
                  {c.nome}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
        <Campo rotulo="Categoria" erro={errors.categoriaId?.message}>
          {(controle) => (
            <NativeSelect {...controle} {...register('categoriaId')}>
              <NativeSelectOption value="">Escolha</NativeSelectOption>
              {categorias.map((c) => (
                <NativeSelectOption key={c.id} value={c.id}>
                  {c.nome}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
      </div>
      <ErroAoSalvar erro={erro} />
      <Button type="submit" variant="outline" className="self-start" disabled={isSubmitting}>
        {isSubmitting ? 'Salvando…' : 'Usar esta conta'}
      </Button>
    </form>
  )
}
