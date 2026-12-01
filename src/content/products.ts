// Produtos da Grupo PRO Store (fotos oficiais de estúdio, 1:1, fundo gelo — assets/src/store).
// Textos e especificações: apenas o que a empresa publica ou o que aparece nas fotos oficiais.
// Preços: src/content/valores.ts (Backdrop e Balcão) e src/content/store.json (demais). Nunca no HTML.

export type CategoryId = 'letras' | 'quadros' | 'backdrop' | 'adesivos' | 'banners';

export interface Product {
  id: string; // mesma chave de store.json → prices
  name: string;
  category?: CategoryId;
  img: string;
  hover?: { img: string; alt: string };
  text: string;
  specs: string[];
  /** link secundário (seção do próprio site) */
  anchor?: string;
  anchorLabel?: string;
  /** produto com valores publicados: CTA principal leva à seção dele na página /valores/ */
  valores?: { href: string; label: string };
}

export const products: Product[] = [
  {
    id: 'backdrop', name: 'Backdrop PRO', category: 'backdrop', img: 'store-backdrop',
    hover: { img: 'store-backdrop-verso', alt: 'Backdrop PRO: verso e estrutura pantográfica' },
    text: 'Estrutura pantográfica de alumínio com tecido Oxford personalizado sem emenda e bag de transporte.',
    specs: ['150 a 450 × 225 cm', 'Montagem sem ferramentas'],
    anchor: '#tabela', anchorLabel: 'Ver tamanhos',
    valores: { href: '/valores/#backdrop', label: 'Ver valores e tamanhos' },
  },
  {
    id: 'balcao', name: 'Balcão PRO', category: 'backdrop', img: 'store-balcao',
    hover: { img: 'store-balcao-estrutura', alt: 'Balcão PRO com estrutura pantográfica' },
    text: 'Estrutura em metal dobrável, tampo em MDF preto e impressão personalizada em Oxford HD.',
    specs: ['79 × 42 × 100 cm montado', '10 kg'],
    anchor: '#tabela', anchorLabel: 'Ver opções',
    valores: { href: '/valores/#balcao', label: 'Ver valores e opções' },
  },
  {
    id: 'display', name: 'Display Menu PRO', img: 'store-display',
    hover: { img: 'store-display-detalhes', alt: 'Display Menu PRO: regulagem de altura e de inclinação' },
    text: 'Expositor de pé para cardápios e avisos, com regulagem de altura e de inclinação.',
    specs: ['Base de aço', 'Altura e inclinação reguláveis'],
  },
  {
    id: 'quadro-dust2', name: 'Quadro Decorativo Dust II', category: 'quadros', img: 'store-quadro-dust2',
    hover: { img: 'store-quadro-dust2-ambiente', alt: 'Quadro Decorativo Dust II em dois tamanhos' },
    text: 'Quadro decorativo com o mapa em relevo e moldura preta.',
    specs: ['Mapa em relevo', 'Moldura preta'],
  },
  {
    id: 'quadro-mirage', name: 'Quadro Decorativo Mirage', category: 'quadros', img: 'store-quadro-mirage',
    hover: { img: 'store-quadro-mirage-ambiente', alt: 'Quadro Decorativo Mirage em dois tamanhos' },
    text: 'Quadro decorativo com o mapa em relevo e moldura preta.',
    specs: ['Mapa em relevo', 'Moldura preta'],
  },
  {
    id: 'rollup', name: 'Roll-up PRO', category: 'banners', img: 'store-rollup',
    hover: { img: 'store-rollup-bolsa', alt: 'Roll-up PRO com bolsa de transporte' },
    text: 'Banner retrátil com impressão personalizada para eventos, recepções e pontos de venda.',
    specs: ['Retrátil', 'Bolsa de transporte'],
  },
  {
    id: 'tecido', name: 'Tecido Oxford personalizado', category: 'backdrop', img: 'store-tecido',
    hover: { img: 'store-tecido-velcro', alt: 'Tecido Oxford com fixação por velcro na estrutura' },
    text: 'Tecido sublimado sem emenda, fosco antirreflexo, lavável e que não amassa.',
    specs: ['Para Backdrop PRO', 'Fixação por velcro'],
    anchor: '#tabela', anchorLabel: 'Ver tamanhos',
  },
];

/** Categorias da Store. Sem produto na vitrine → `order`: pedido sob encomenda pelo WhatsApp (nunca link vazio). */
export const categories: { id: CategoryId; label: string; img: string; order?: string }[] = [
  { id: 'letras', label: 'Letras PVC', img: 'store-cat-letras', order: 'Letras em PVC' },
  { id: 'quadros', label: 'Quadros decorativos', img: 'store-cat-quadros' },
  { id: 'backdrop', label: 'Backdrop', img: 'store-cat-backdrop' },
  { id: 'adesivos', label: 'Adesivos', img: 'store-cat-adesivos', order: 'Adesivos personalizados' },
  { id: 'banners', label: 'Banners', img: 'store-cat-banners' },
];
