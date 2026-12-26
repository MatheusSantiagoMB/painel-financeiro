import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getDocs, limit, orderBy, query, where } from 'firebase/firestore/lite'
import { type ContaComDias, prepararLancamento } from '@/dominio/cartao'
import { mesDaData } from '@/dominio/datas'
import { somarCentavos } from '@/dominio/dinheiro'
import { CAMPOS_DE_OUTRAS_FASES } from '@/dominio/lancamentos'
import { datasDevidas, idDoFixoNoMes, programarNovo, reativar, reprogramar } from '@/dominio/plano'
import { apagar, colecao, criar, editar, exigir, gravar, ler } from '@/lib/firebase'
import {
  type DadosFixo,
  type DadosMeta,
  type DadosMovimentoDaMeta,
  esquemaFixo,
  esquemaMeta,
  esquemaMovimentoDaMeta,
  esquemaTeto,
  type Fixo,
  type Meta,
  type MovimentoDaMeta,
  type Teto,
} from './esquema'

/** O teto do mês, ou o último definido antes dele. Mês novo começa com o anterior. */
export function useTeto(uid: string, mes: string) {
  return useQuery({
    queryKey: ['teto', uid, mes],
    queryFn: async (): Promise<Teto | null> => {
      const resposta = await getDocs(
        query(
          colecao(uid, 'orcamentos', esquemaTeto),
          where('mes', '<=', mes),
          orderBy('mes', 'desc'),
          limit(1),
        ),
      )
      return resposta.docs[0]?.data() ?? null
    },
  })
}

export function useSalvarTeto(uid: string) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (campos: { mes: string; limiteCentavos: number; categoriasFora: string[] }) =>
      gravar((t) => criar(t, uid, [{ nome: 'orcamentos', id: campos.mes, campos }])),
    onSettled: () => cliente.invalidateQueries({ queryKey: ['teto', uid] }),
  })
}

const CINCO_MINUTOS = 5 * 60 * 1000

export function useFixos(uid: string) {
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['fixos', uid],
    queryFn: async (): Promise<Fixo[]> => {
      const resposta = await getDocs(colecao(uid, 'recorrencias', esquemaFixo))
      const fixos = resposta.docs.map((d) => d.data())
      // Outro aparelho pode ter acabado de lançar, depois de este ler a lista do mês.
      if (fixos.some((f) => Math.abs(Date.now() - f.atualizadoEm) < CINCO_MINUTOS)) {
        cliente.invalidateQueries({ queryKey: ['lancamentos', uid] })
        cliente.invalidateQueries({ queryKey: ['saldos', uid] })
      }
      return fixos.sort((a, b) => a.dia - b.dia || a.descricao.localeCompare(b.descricao, 'pt-BR'))
    },
  })
}

function useAtualizarFixos(uid: string) {
  const cliente = useQueryClient()
  return () => cliente.invalidateQueries({ queryKey: ['fixos', uid] })
}

interface SalvarFixo {
  id: string
  dados: DadosFixo
  hoje: string
  /** Na edição, o `geradoAte` que estava na tela. Nulo cria. */
  vistoAte: string | null
}

export function useSalvarFixo(uid: string) {
  return useMutation({
    mutationFn: ({ id, dados, hoje, vistoAte }: SalvarFixo) =>
      gravar(async (t) => {
        const { campos, vezes, comecaNoProximo } = dados
        const atual = await ler(t, uid, 'recorrencias', id, esquemaFixo)
        if (vistoAte !== null) {
          const fixo = atual ?? (await exigir(t, uid, 'recorrencias', id, esquemaFixo))
          const programacao = reprogramar(fixo, { dia: campos.dia, vezes, vistoAte }, hoje)
          editar(t, uid, { nome: 'recorrencias', id, campos: { ...campos, ...programacao } })
          return
        }
        const programacao = programarNovo(hoje, comecaNoProximo, vezes)
        await criar(t, uid, [
          { nome: 'recorrencias', id, campos: { ...campos, ...programacao, ativa: true } },
        ])
        // A tentativa anterior gravou sem a resposta chegar, e o deste mês pode ter sido lançado
        // com o valor antigo. Sai, e volta com o corrigido.
        if (atual) apagar(t, uid, 'lancamentos', idDoFixoNoMes(id, mesDaData(hoje)))
      }),
    onSettled: useAtualizarFixos(uid),
  })
}

export function usePausarFixo(uid: string) {
  return useMutation({
    mutationFn: ({ id, ativa, hoje }: { id: string; ativa: boolean; hoje: string }) =>
      gravar(async (t) => {
        const atual = await exigir(t, uid, 'recorrencias', id, esquemaFixo)
        if (atual.ativa === ativa) return
        const campos = ativa ? { ativa, ...reativar(atual, hoje) } : { ativa }
        editar(t, uid, { nome: 'recorrencias', id, campos })
      }),
    onSettled: useAtualizarFixos(uid),
  })
}

/** O que já foi lançado continua na lista. */
export function useExcluirFixo(uid: string) {
  return useMutation({
    mutationFn: (id: string) => gravar(async (t) => apagar(t, uid, 'recorrencias', id)),
    onSettled: useAtualizarFixos(uid),
  })
}

/**
 * Sem servidor, o app lança ao abrir o que venceu. O fixo é relido dentro da transação e
 * `geradoAte` avança junto com os lançamentos: dois aparelhos não duplicam, e um lançamento que a
 * pessoa excluiu não volta.
 */
export function useLancarFixos(
  uid: string,
  fixos: Fixo[] | undefined,
  hoje: string,
  contas: ContaComDias[] | undefined,
) {
  const cliente = useQueryClient()
  // Sem as contas não dá para saber em que fatura o fixo cai.
  const devidos = (contas ? (fixos ?? []) : []).filter((f) => datasDevidas(f, hoje).length > 0)
  return useQuery({
    queryKey: [
      'fixos-lancados',
      uid,
      hoje,
      devidos.map((f) => [f.id, f.geradoAte, f.atualizadoEm]),
    ],
    enabled: devidos.length > 0,
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async () => {
      try {
        for (const { id } of devidos)
          await gravar((t) => lancarVencidos(t, uid, id, hoje, contas ?? []))
      } finally {
        // Também depois de erro: parte dos fixos pode ter sido lançada.
        cliente.invalidateQueries({ queryKey: ['lancamentos', uid] })
        cliente.invalidateQueries({ queryKey: ['saldos', uid] })
      }
      cliente.invalidateQueries({ queryKey: ['fixos', uid] })
      return devidos.length
    },
  })
}

async function lancarVencidos(
  t: Parameters<Parameters<typeof gravar>[0]>[0],
  uid: string,
  id: string,
  hoje: string,
  contas: ContaComDias[],
) {
  const fixo = await ler(t, uid, 'recorrencias', id, esquemaFixo)
  if (!fixo) return
  const datas = datasDevidas(fixo, hoje)
  const ultima = datas.at(-1)
  if (!ultima) return
  const { tipo, valorCentavos, descricao, contaId, categoriaId } = fixo
  await criar(
    t,
    uid,
    datas.flatMap((data) =>
      prepararLancamento(
        idDoFixoNoMes(id, mesDaData(data)),
        {
          tipo,
          valorCentavos,
          descricao,
          contaId,
          categoriaId,
          data,
          ocultoNasAnalises: false,
        },
        contas,
      ).map((l) => ({
        nome: 'lancamentos' as const,
        id: l.id,
        campos: {
          ...CAMPOS_DE_OUTRAS_FASES,
          ...l.campos,
          origem: 'recorrencia',
          recorrenciaId: id,
        },
        seExistir: 'manter' as const,
      })),
    ),
  )
  editar(t, uid, { nome: 'recorrencias', id, campos: { geradoAte: mesDaData(ultima) } })
}

export function useMetas(uid: string) {
  return useQuery({
    queryKey: ['metas', uid],
    queryFn: async (): Promise<Meta[]> => {
      const resposta = await getDocs(colecao(uid, 'metas', esquemaMeta))
      return resposta.docs.map((d) => d.data()).sort((a, b) => a.criadoEm - b.criadoEm)
    },
  })
}

export function useMovimentos(uid: string, metaId: string | undefined) {
  return useQuery({
    enabled: metaId !== undefined,
    queryKey: ['metas', uid, metaId, 'movimentos'],
    queryFn: async (): Promise<{ guardadoCentavos: number; movimentos: MovimentoDaMeta[] }> => {
      const resposta = await getDocs(
        colecao(uid, `metas/${metaId}/movimentos`, esquemaMovimentoDaMeta),
      )
      const movimentos = resposta.docs
        .map((d) => d.data())
        .sort((a, b) => b.data.localeCompare(a.data) || b.criadoEm - a.criadoEm)
      return { guardadoCentavos: somarCentavos(movimentos.map((m) => m.valorCentavos)), movimentos }
    },
  })
}

function useAtualizarMetas(uid: string) {
  const cliente = useQueryClient()
  return () => cliente.invalidateQueries({ queryKey: ['metas', uid] })
}

export function useSalvarMeta(uid: string) {
  return useMutation({
    mutationFn: ({ id, nova, dados }: { id: string; nova: boolean; dados: DadosMeta }) =>
      gravar(async (t) => {
        if (nova) await criar(t, uid, [{ nome: 'metas', id, campos: dados }])
        else editar(t, uid, { nome: 'metas', id, campos: dados })
      }),
    onSettled: useAtualizarMetas(uid),
  })
}

/** Os movimentos vão junto: o Firestore não apaga subcoleção sozinho. */
export function useExcluirMeta(uid: string) {
  return useMutation({
    mutationFn: async (id: string) => {
      // Relidos agora: outro aparelho pode ter guardado algo depois que a tela abriu.
      const movimentos = await getDocs(
        colecao(uid, `metas/${id}/movimentos`, esquemaMovimentoDaMeta),
      )
      await gravar(async (t) => {
        for (const m of movimentos.docs) apagar(t, uid, `metas/${id}/movimentos`, m.id)
        apagar(t, uid, 'metas', id)
      })
    },
    onSettled: useAtualizarMetas(uid),
  })
}

interface Movimentar {
  metaId: string
  id: string
  retirar: boolean
  dados: DadosMovimentoDaMeta
}

export function useMovimentar(uid: string) {
  return useMutation({
    mutationFn: ({ metaId, id, retirar, dados: { valor, data, doSalario } }: Movimentar) =>
      gravar(async (t) => {
        await exigir(t, uid, 'metas', metaId, esquemaMeta)
        await criar(t, uid, [
          {
            nome: `metas/${metaId}/movimentos`,
            id,
            campos: { valorCentavos: retirar ? -valor : valor, data, doSalario },
          },
        ])
      }),
    onSettled: useAtualizarMetas(uid),
  })
}

export function useExcluirMovimentoDaMeta(uid: string) {
  return useMutation({
    mutationFn: ({ metaId, id }: { metaId: string; id: string }) =>
      gravar(async (t) => apagar(t, uid, `metas/${metaId}/movimentos`, id)),
    onSettled: useAtualizarMetas(uid),
  })
}
