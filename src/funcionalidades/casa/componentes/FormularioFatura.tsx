import type { FieldErrors, UseFormRegister } from 'react-hook-form'
import type { z } from 'zod'
import { Campo } from '@/componentes/Campo'
import { Input } from '@/componentes/ui/input'
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select'
import { CARTOES, type Cartao, type formularioFatura, nomeDoCartao, type Pessoa } from '../esquema'

export type CamposFatura = z.input<typeof formularioFatura>

interface Props {
  register: UseFormRegister<CamposFatura>
  errors: FieldErrors<CamposFatura>
  pessoas: Pessoa[]
  /** O arquivo já diz de qual cartão é. */
  cartaoFixo?: Cartao | undefined
  /** A fatura já existe: total e quem paga continuam os dela. */
  existente?: boolean
}

/** Os campos da fatura, iguais ao criar e ao editar. */
export function CamposDaFatura({ register, errors, pessoas, cartaoFixo, existente }: Props) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Campo rotulo="Cartão" erro={errors.cartao?.message}>
        {(controle) =>
          cartaoFixo ? (
            <Input {...controle} value={nomeDoCartao(cartaoFixo)} readOnly />
          ) : (
            <NativeSelect {...controle} {...register('cartao')}>
              {CARTOES.map(({ valor, nome }) => (
                <NativeSelectOption key={valor} value={valor}>
                  {nome}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )
        }
      </Campo>
      <Campo rotulo="Vencimento" erro={errors.vencimento?.message}>
        {(controle) => <Input {...controle} {...register('vencimento')} type="date" />}
      </Campo>
      {!existente && (
        <>
          <Campo
            rotulo="Total da fatura (opcional)"
            erro={errors.total?.message}
            ajuda="O que está escrito na fatura, para conferir a soma."
          >
            {(controle) => (
              <Input
                {...controle}
                {...register('total')}
                inputMode="decimal"
                placeholder="0,00"
                autoComplete="off"
                className="tabular-nums"
              />
            )}
          </Campo>
          <Campo
            rotulo="Quem paga ao banco"
            erro={errors.quemPagaId?.message}
            ajuda="Os outros devem a parte deles a essa pessoa."
          >
            {(controle) => (
              <NativeSelect {...controle} {...register('quemPagaId')}>
                {pessoas
                  .filter((p) => p.ativa)
                  .map((p) => (
                    <NativeSelectOption key={p.pessoaId} value={p.pessoaId}>
                      {p.nome}
                    </NativeSelectOption>
                  ))}
              </NativeSelect>
            )}
          </Campo>
        </>
      )}
    </div>
  )
}
