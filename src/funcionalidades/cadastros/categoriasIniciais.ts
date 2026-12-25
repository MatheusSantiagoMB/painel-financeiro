import type { DadosCategoria } from './esquema'

/** Criadas no primeiro acesso. O id fixo impede que dois aparelhos criem o conjunto duas vezes. */
export const CATEGORIAS_INICIAIS: ({ id: string } & DadosCategoria)[] = [
  { id: 'mercado', nome: 'Mercado', tipo: 'saida', icone: 'carrinho', cor: 'verde' },
  { id: 'moradia', nome: 'Moradia', tipo: 'saida', icone: 'casa', cor: 'azul' },
  {
    id: 'contas-da-casa',
    nome: 'Água, luz e internet',
    tipo: 'saida',
    icone: 'recibo',
    cor: 'ocre',
  },
  { id: 'transporte', nome: 'Transporte', tipo: 'saida', icone: 'onibus', cor: 'petroleo' },
  { id: 'comer-fora', nome: 'Comer fora', tipo: 'saida', icone: 'prato', cor: 'laranja' },
  { id: 'saude', nome: 'Saúde', tipo: 'saida', icone: 'coracao', cor: 'rosa' },
  { id: 'lazer', nome: 'Lazer', tipo: 'saida', icone: 'lazer', cor: 'roxo' },
  { id: 'educacao', nome: 'Educação', tipo: 'saida', icone: 'livro', cor: 'azul' },
  { id: 'compras', nome: 'Compras', tipo: 'saida', icone: 'roupa', cor: 'rosa' },
  { id: 'outros-gastos', nome: 'Outros gastos', tipo: 'saida', icone: 'etiqueta', cor: 'cinza' },
  { id: 'salario', nome: 'Salário', tipo: 'entrada', icone: 'maleta', cor: 'verde' },
  { id: 'renda-extra', nome: 'Renda extra', tipo: 'entrada', icone: 'moedas', cor: 'ocre' },
  {
    id: 'outras-entradas',
    nome: 'Outras entradas',
    tipo: 'entrada',
    icone: 'etiqueta',
    cor: 'cinza',
  },
]
