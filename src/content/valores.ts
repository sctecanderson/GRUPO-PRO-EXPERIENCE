/*
 * FONTE ÚNICA DE PREÇOS do Grupo PRO (página /valores/, vitrine da Store e tabela comercial da home).
 * Para atualizar um valor, troque só aqui. Nenhum componente guarda preço próprio.
 *
 * Regras:
 * - `avista`: valor à vista em reais.
 * - `parcelas[n]`: valor de CADA parcela no cartão em n vezes. `null` = condição ainda não informada pela empresa:
 *   a página mostra "condição confirmada pelo atendimento" e nunca calcula juros por conta própria.
 * - `totais[n]`: total oficial da compra naquela condição (quando a parcela é arredondada em centavos, preserva o total exato da tabela).
 * Valores das referências comerciais informadas pelo cliente em 01/12/2026 e tabela de parcelamento (3x, 6x, 10x) dos Backdrops em 03/12/2026.
 * PENDENTE: referência comercial de 3x e 6x do Balcão.
 * Medidas com laterais informadas em 01/12/2026: PRO 375 = 445 cm e PRO 450 = 520 cm.
 */
import pricing from './pricing.json' with { type: 'json' };

export const INSTALLMENTS = [3, 6, 10] as const;
export type Installment = (typeof INSTALLMENTS)[number];

export interface Offer {
  avista: number;
  parcelas: Record<Installment, number | null>;
  totais?: Partial<Record<Installment, number>>;
}

type Plan = [parcela: number, total: number];
const offer = (avista: number, p10: number, p3: Plan | null = null, p6: Plan | null = null): Offer => ({
  avista,
  parcelas: { 3: p3?.[0] ?? null, 6: p6?.[0] ?? null, 10: p10 },
  totais: { ...(p3 ? { 3: p3[1] } : {}), ...(p6 ? { 6: p6[1] } : {}) },
});

type SizeId = '150' | '225' | '300' | '375' | '450';

export interface BackdropModel {
  id: SizeId;
  name: string;
  width: number; // frente, cm
  height: number;
  /** largura total com as laterais (cm); null = medida ainda não confirmada */
  sidesWidth: number | null;
  use: string;
  featured?: string;
  offer: Offer;
}

const size = (id: SizeId) => pricing.sizes.find((s) => s.id === id)!;
const model = (id: SizeId, sidesWidth: number | null, o: Offer, featured?: string): BackdropModel => ({
  id, name: `PRO ${id}`, width: size(id).width, height: size(id).height, sidesWidth, use: size(id).use, featured, offer: o,
});

export const backdrop: BackdropModel[] = [
  model('150', 220, offer(2399, 289.9, [866.33, 2599], [449.83, 2699])),
  model('225', 296, offer(2999, 369.9, [1066.33, 3199], [549.83, 3299])),
  model('300', 370, offer(3499, 399.9, [1233, 3699], [633.17, 3799]), 'Mais procurado'),
  model('375', 445, offer(4299, 489.9, [1499.67, 4499], [783.17, 4699])),
  model('450', 520, offer(4799, 539.9, [1666.33, 4999], [866.5, 5199])),
];

export const balcao = {
  avulso: offer(1899, 229.9),
  combo: offer(1699, 209.9),
};
/** economia à vista do Balcão PRO comprado junto com um Backdrop PRO */
export const balcaoEconomia = balcao.avulso.avista - balcao.combo.avista;

/** Complementos para quem tem (ou está comprando) a estrutura Backdrop PRO, por tamanho */
export const blackout: Record<SizeId, Offer> = {
  '150': offer(180, 22.5),
  '225': offer(195, 24),
  '300': offer(220, 27.5),
  '375': offer(250, 31),
  '450': offer(285, 35),
};

export const reposicao: Record<SizeId, Offer> = {
  '150': offer(699, 85.9),
  '225': offer(799, 97.9),
  '300': offer(899, 109.9),
  '375': offer(1099, 129.9),
  '450': offer(1199, 137.9),
};

export const SIZE_IDS: SizeId[] = ['150', '225', '300', '375', '450'];

const min = (os: Offer[]) => Math.min(...os.map((o) => o.avista));
export const fromPrice = {
  backdrop: min(backdrop.map((m) => m.offer)),
  balcao: balcao.avulso.avista, // venda avulsa (o valor do combo exige a compra de um Backdrop PRO)
  blackout: min(Object.values(blackout)),
  reposicao: min(Object.values(reposicao)),
};

/**
 * Preço "a partir de" mostrado na vitrine da Store (mesma fonte da página /valores/).
 * Produto fora desta lista continua com o valor definido em store.json ("Sob consulta").
 */
export const storePrices: Record<string, number> = {
  backdrop: fromPrice.backdrop,
  balcao: fromPrice.balcao,
};

/** Condições comerciais vigentes (somente as confirmadas pela empresa) */
export const conditions: { title: string; text: string }[] = [
  { title: 'Duas unidades', text: '5% de desconto na compra de duas unidades. Quantidades maiores sob consulta.' },
  { title: 'Pagamento', text: 'À vista em 2 vezes (50% no pedido e 50% no despacho, mediante envio de foto após a produção) ou no cartão em até 10x, nos valores informados em cada produto.' },
  { title: 'Frete', text: 'Grátis para Sul e Sudeste nos produtos elegíveis. Demais regiões: consulte o frete para o seu CEP.' },
  { title: 'Arte', text: 'A criação da arte não está inclusa. Desenvolvemos o layout sob orçamento.' },
  { title: 'Produção', text: pricing.production },
  { title: 'Reposição e adicionais', text: 'Valores para clientes que já possuem a estrutura Backdrop PRO. Frete da reposição não incluso.' },
];

// ---------- formatação e cálculo ----------
const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
/** exibição: espaço não separável entre R$ e o número */
export const brl = (v: number) => fmt.format(v);
/** mensagens de WhatsApp: espaço comum */
export const brlText = (v: number) => fmt.format(v).replace(/ /g, ' ');
export const cardTotal = (o: Offer, n: Installment): number | null => {
  const p = o.parcelas[n];
  if (p === null) return null;
  return o.totais?.[n] ?? Math.round(p * n * 100) / 100;
};
