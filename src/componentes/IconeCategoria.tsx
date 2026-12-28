import {
  BriefcaseBusiness,
  Bus,
  Clapperboard,
  Coins,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  type LucideIcon,
  PawPrint,
  Plane,
  ReceiptText,
  Shirt,
  ShoppingCart,
  Smartphone,
  Tag,
  Utensils,
} from 'lucide-react'
import type { Cor, Icone } from '@/lib/aparencia'
import { Figura } from './Figura'

const DESENHOS: Record<Icone, LucideIcon> = {
  carrinho: ShoppingCart,
  casa: House,
  onibus: Bus,
  coracao: HeartPulse,
  lazer: Clapperboard,
  prato: Utensils,
  livro: GraduationCap,
  roupa: Shirt,
  recibo: ReceiptText,
  maleta: BriefcaseBusiness,
  presente: Gift,
  pata: PawPrint,
  aviao: Plane,
  celular: Smartphone,
  moedas: Coins,
  etiqueta: Tag,
}

export function IconeCategoria({ icone, cor }: { icone: Icone; cor: Cor }) {
  return <Figura Icone={DESENHOS[icone]} cor={cor} />
}
