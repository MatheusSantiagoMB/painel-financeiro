import { destinoDaCasa } from '@/dominio/casa'
import { useUsuario } from '@/funcionalidades/acesso/contexto'
import { useCategorias, useContas } from '@/funcionalidades/cadastros/api'
import {
  acharEu,
  useDespesasRecentes,
  useDestino,
  useFaturas,
  useLevarAoPainel,
  usePessoas,
} from '@/funcionalidades/casa/api'
import { dataDeHoje } from '@/lib/agora'

/** A minha parte das despesas e das faturas da casa entra no painel sem eu fazer nada. */
export function useParteDaCasa() {
  const { uid, email } = useUsuario()
  const hoje = dataDeHoje()
  const eu = acharEu(usePessoas().data, email)
  const contas = useContas(uid).data
  const categorias = useCategorias(uid).data
  const daCasa = eu !== undefined
  const faturas = useFaturas(daCasa)
  const despesas = useDespesasRecentes(hoje, daCasa)
  const escolhido = useDestino(uid)
  const destino =
    escolhido.data === undefined || !contas || !categorias
      ? undefined
      : destinoDaCasa(escolhido.data, contas, categorias)
  const noPainel = useLevarAoPainel({
    uid,
    hoje,
    pessoaId: eu?.pessoaId,
    faturas: faturas.data,
    despesas: despesas.data,
    destino,
    categorias: (categorias ?? [])
      .filter((c) => c.tipo === 'saida' && !c.arquivada)
      .map((c) => c.id),
  })
  const falha = [escolhido, faturas, despesas, noPainel].find((c) => c.isError)
  return { eu, destino, falha }
}
