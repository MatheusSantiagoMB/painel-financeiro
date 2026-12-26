// Abre o arquivo no próprio navegador. Ele não é enviado a lugar nenhum.
import { type ArquivoLido, lerCsvDoNubank, lerOfx } from '@/dominio/importacao'
import { vencimentoNoNome } from '@/dominio/leituraFatura'
import { decodificar } from '@/lib/arquivos'

const LIMITE_EM_BYTES = 5 * 1024 * 1024

export interface ArquivoAberto extends ArquivoLido {
  nome: string
  /** O CSV é fatura de cartão; o OFX pode ser dos dois. */
  soCartao: boolean
  vencimento: string | null
}

/** As mensagens já vêm prontas para a tela. */
export async function abrirArquivo(arquivo: File): Promise<ArquivoAberto> {
  if (arquivo.size > LIMITE_EM_BYTES) throw new Error('O arquivo passa de 5 MB.')
  const texto = decodificar(new Uint8Array(await arquivo.arrayBuffer()))
  const csv = lerCsvDoNubank(texto)
  const lido = csv ?? lerOfx(texto)
  if (!lido) {
    throw new Error('Não reconheci este arquivo. Use a fatura do Nubank em CSV ou um extrato OFX.')
  }
  if (lido.linhas.length === 0) throw new Error('Não achei nenhum lançamento neste arquivo.')
  return {
    ...lido,
    nome: arquivo.name,
    soCartao: csv !== null,
    vencimento: vencimentoNoNome(arquivo.name),
  }
}
