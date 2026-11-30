// Serviços confirmados nos sites do Grupo PRO (grupopro.art.br, backdrop.grupopro.art.br e protótipo).
// Textos curtos derivados das descrições publicadas pela empresa. Fotos: trabalhos reais.

export interface Service {
  title: string;
  text: string;
  img?: string; // prefixo em public/img
  widths?: [number, number];
  brand?: { name: string; color: string };
}

export const services: Service[] = [
  {
    title: 'Impressão digital',
    text: 'Impressão em alta definição em tecidos, lonas e adesivos, com tinta ecologicamente correta.',
    img: 'work-wagner-silva', widths: [480, 900],
    brand: { name: 'ProPrint', color: '#FF7B32' },
  },
  {
    title: 'Adesivos',
    text: 'Adesivos com impressão e recorte eletrônico para vitrines, ambientes e pontos de venda.',
    img: 'work-adesivos', widths: [480, 960],
    brand: { name: 'ProPrint', color: '#FF7B32' },
  },
  {
    title: 'Envelopamento',
    text: 'Plotagem de frotas com materiais importados de alta qualidade e durabilidade.',
    img: 'work-envelopamento', widths: [480, 960],
  },
  {
    title: 'Fachadas em ACM',
    text: 'Fachadas modernas que geram impacto visual e atraem mais clientes.',
    img: 'work-fachada-comercial', widths: [480, 960],
    brand: { name: 'ProView', color: '#FF5954' },
  },
  {
    title: 'Letras caixa',
    text: 'Efeito 3D com grande variedade de acabamentos e materiais.',
    img: 'work-letras-caixa', widths: [480, 960],
    brand: { name: 'ProView', color: '#FF5954' },
  },
  {
    title: 'Luminosos e totens',
    text: 'Mais destaque e visibilidade para a sua empresa.',
    img: 'work-luminosos', widths: [480, 960],
    brand: { name: 'ProView', color: '#FF5954' },
  },
  {
    title: 'Estruturas para eventos',
    text: 'Backdrop PRO, balcões, roll-ups e tecidos personalizados para eventos e ativações.',
    img: 'work-ademicon', widths: [480, 900],
  },
  {
    title: 'Marketing de performance',
    text: 'Anúncios online para comércio local e lojas virtuais, com estratégias 100% personalizadas.',
    brand: { name: 'ProAds Time', color: '#55E49A' },
  },
];

export const arrival = {
  title: 'Grupo PRO',
  text: 'Rua José Laércio Gonzaga, 120 · Galpão 01 e 02 · Brusque/SC',
  img: 'work-sede', widths: [640, 1280] as [number, number],
};
