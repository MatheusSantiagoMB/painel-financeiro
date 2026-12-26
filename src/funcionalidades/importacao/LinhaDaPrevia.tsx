import { Dinheiro } from '@/componentes/Dinheiro'
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from '@/componentes/ui/native-select'
import { formatarData } from '@/dominio/datas'
import type { LinhaLida } from '@/dominio/importacao'

export interface Escolha {
  incluir: boolean
  /** Id da categoria, `conta:` e o id da outra conta, ou `pessoa:` e o id de quem pagou. */
  destino: string
  /** `minha`, ou `outra:` ou `metade:` e o id da pessoa. */
  deQuem: string
}

export interface Opcao {
  id: string
  nome: string
}

interface Props {
  linha: LinhaLida
  situacao: 'nova' | 'existe' | 'parecida'
  escolha: Escolha
  categorias: Opcao[]
  outrasContas: Opcao[]
  /** Só na fatura do cartão. */
  pessoas: Opcao[]
  /** Só no extrato da conta: quem pode ter pago o que devia. */
  pagadores: Opcao[]
  /** A parte do dono no pagamento de uma fatura dividida. */
  parteCentavos: number | undefined
  aoMudar: (mudanca: Partial<Escolha>) => void
}

export function LinhaDaPrevia(props: Props) {
  const { linha, situacao, escolha, categorias, outrasContas, pessoas, pagadores } = props
  const { parteCentavos, aoMudar } = props
  const { descricao, data, valorCentavos, parcelaNumero, parcelaTotal } = linha
  const jaExiste = situacao === 'existe'
  const soDeOutra = escolha.deQuem.startsWith('outra:')

  return (
    <li className="flex flex-col gap-2 border-t py-3">
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={escolha.incluir && !jaExiste}
          disabled={jaExiste}
          onChange={(evento) => aoMudar({ incluir: evento.target.checked })}
          className="size-5 shrink-0 accent-ring"
        />
        <span className="min-w-0 flex-1">
          <span className="block font-medium break-words">
            {descricao}
            {parcelaTotal !== null && (
              <span className="text-muted-foreground">
                {' '}
                {parcelaNumero}/{parcelaTotal}
              </span>
            )}
          </span>
          <span className="block text-sm text-muted-foreground">
            {formatarData(data)}
            {jaExiste && ', já está no app'}
            {situacao === 'parecida' && ', parece repetido: há outro igual no app'}
          </span>
        </span>
        <Dinheiro centavos={valorCentavos} comSinal className="font-semibold" />
      </label>
      {escolha.incluir && !jaExiste && (
        <div className="grid grid-cols-2 gap-3 pl-8">
          {pessoas.length > 0 && valorCentavos < 0 && (
            <NativeSelect
              aria-label={`De quem é ${descricao}`}
              value={escolha.deQuem}
              onChange={(evento) => aoMudar({ deQuem: evento.target.value })}
            >
              <NativeSelectOption value="minha">É meu</NativeSelectOption>
              {pessoas.map(({ id, nome }) => (
                <NativeSelectOption key={id} value={`outra:${id}`}>
                  De {nome}
                </NativeSelectOption>
              ))}
              {pessoas.map(({ id, nome }) => (
                <NativeSelectOption key={id} value={`metade:${id}`}>
                  Metade de {nome}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
          {!soDeOutra && (
            <NativeSelect
              aria-label={`Categoria de ${descricao}`}
              value={escolha.destino}
              onChange={(evento) => aoMudar({ destino: evento.target.value })}
            >
              <NativeSelectOption value="">Escolha</NativeSelectOption>
              {categorias.map(({ id, nome }) => (
                <NativeSelectOption key={id} value={id}>
                  {nome}
                </NativeSelectOption>
              ))}
              {pagadores.length > 0 && valorCentavos > 0 && (
                <NativeSelectOptGroup label="Pagou o que te devia">
                  {pagadores.map(({ id, nome }) => (
                    <NativeSelectOption key={id} value={`pessoa:${id}`}>
                      {nome}
                    </NativeSelectOption>
                  ))}
                </NativeSelectOptGroup>
              )}
              {outrasContas.length > 0 && (
                <NativeSelectOptGroup
                  label={valorCentavos < 0 ? 'Não é gasto: foi para' : 'Não é entrada: veio de'}
                >
                  {outrasContas.map(({ id, nome }) => (
                    <NativeSelectOption key={id} value={`conta:${id}`}>
                      {nome}
                    </NativeSelectOption>
                  ))}
                </NativeSelectOptGroup>
              )}
            </NativeSelect>
          )}
          {parteCentavos !== undefined && parteCentavos !== valorCentavos && (
            <p className="col-span-2 text-sm text-muted-foreground">
              Entra só a sua parte, <Dinheiro centavos={Math.abs(parteCentavos)} />. O resto é de
              quem te deve.
            </p>
          )}
        </div>
      )}
    </li>
  )
}
