import { z } from 'zod'

const comCodigo = z.object({ code: z.string() })

const SEM_CONEXAO = 'Sem conexão com o banco. Confira a internet e tente de novo.'

const MENSAGENS: Record<string, string> = {
  unavailable: SEM_CONEXAO,
  // A versão leve do Firestore usa este código quando a chamada nem chega ao servidor.
  unknown: SEM_CONEXAO,
  'permission-denied':
    'O banco recusou a operação. Se você já usava o app, saia e entre de novo; se continuar, as regras precisam de revisão.',
  'not-found': 'Este registro não existe mais. Ele pode ter sido apagado em outro aparelho.',
  'resource-exhausted': 'A cota gratuita de hoje acabou. O banco volta a responder amanhã.',
  'casa/de-outra-casa':
    'Esta pessoa já faz parte de outra casa. Ela precisa sair de lá antes de entrar nesta.',
  'cartao/muda-o-mes':
    'Essa troca mudaria o mês de todas as faturas deste cartão. Crie outro cartão com os dias novos e arquive este.',
  'failed-precondition':
    'O banco ainda está preparando esta consulta. Tente daqui a alguns minutos.',
}

export const ehFaltaDeConexao = (erro: unknown) =>
  ['unavailable', 'deadline-exceeded', 'unknown'].includes(
    comCodigo.safeParse(erro).data?.code ?? '',
  )

export function mensagemDoErro(erro: unknown): string {
  if (erro instanceof z.ZodError) return 'Há um registro em formato que o app não reconhece.'
  const codigo = comCodigo.safeParse(erro).data?.code
  return MENSAGENS[codigo ?? ''] ?? `Algo falhou${codigo ? ` (${codigo})` : ''}. Tente de novo.`
}
