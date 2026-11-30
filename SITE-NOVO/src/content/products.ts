// Produtos da Grupo PRO Store (imagens oficiais do Grupo PRO, padronizadas em fundo claro).
// `hover`: segunda imagem real, quando existir. Especificações apenas as publicadas pela empresa.

export interface Product {
  id: string;
  name: string;
  img: string;
  hover?: { img: string; widths: [number, number]; alt: string };
  text: string;
  specs: string[];
  anchor?: string;
}

export const products: Product[] = [
  {
    id: 'backdrop', name: 'Backdrop PRO', img: 'prod-backdrop',
    hover: { img: 'work-ademicon', widths: [480, 900], alt: 'Backdrop PRO em evento' },
    text: 'Estrutura pantográfica de alumínio com tecido Oxford personalizado sem emenda e bag de transporte.',
    specs: ['150 a 450 × 225 cm', 'Montagem em 3 minutos, sem ferramentas'],
    anchor: '#tabela',
  },
  {
    id: 'balcao', name: 'Balcão PRO', img: 'prod-balcao',
    text: 'Estrutura em metal dobrável, tampo em MDF preto e impressão personalizada em Oxford HD.',
    specs: ['79 × 42 × 100 cm montado', '10 kg · montagem sem ferramentas'],
    anchor: '#tabela',
  },
  {
    id: 'rollup', name: 'Banner Roll-up', img: 'prod-rollup',
    text: 'Banner retrátil com impressão personalizada para eventos, recepções e pontos de venda.',
    specs: ['Medidas sob consulta'],
  },
  {
    id: 'tecido', name: 'Tecido Oxford personalizado', img: 'prod-tecido',
    hover: { img: 'work-capebe', widths: [480, 900], alt: 'Tecido personalizado aplicado em backdrop' },
    text: 'Tecido sublimado sem emenda, fosco antirreflexo, lavável e que não amassa.',
    specs: ['Para estruturas Backdrop PRO', 'Reposição sem trocar a estrutura'],
    anchor: '#tabela',
  },
  {
    id: 'portamenu', name: 'Porta Menu Expositor Ajustável', img: 'prod-portamenu',
    text: 'Expositor de pé com altura ajustável para cardápios e avisos.',
    specs: ['Medidas sob consulta'],
  },
];
