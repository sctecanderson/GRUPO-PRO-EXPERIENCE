// Trabalhos reais publicados pelo Grupo PRO (backdrop.grupopro.art.br e grupopro.art.br).
// Para incluir um projeto: adicionar a foto em assets/src, registrar em scripts/build-images.mjs e listar aqui.

export type Category = 'Eventos' | 'Fachadas' | 'Letreiros' | 'Envelopamento' | 'Adesivos';
// Categorias sem fotos reais ainda (Impressão digital, Comunicação visual) entram quando houver material.
export const categories: Category[] = ['Eventos', 'Fachadas', 'Letreiros', 'Envelopamento', 'Adesivos'];

export interface Work {
  img: string; // prefixo gerado em public/img (sem largura/extensão)
  widths: [number, number];
  ratio: number; // largura / altura
  kind: string;
  cat: Category;
  client?: string;
}

const backdrop = (img: string, client: string): Work => ({
  img: `work-${img}`, widths: [480, 900], ratio: 0.75, kind: 'Backdrop PRO', cat: 'Eventos', client,
});

export const works: Work[] = [
  backdrop('ademicon', 'Ademicon'),
  { img: 'work-fachada-comercial', widths: [480, 960], ratio: 1, kind: 'Fachada comercial', cat: 'Fachadas' },
  backdrop('auto-prime', 'Auto Prime'),
  { img: 'work-envelopamento', widths: [480, 960], ratio: 1, kind: 'Envelopamento', cat: 'Envelopamento' },
  backdrop('wagner-silva', 'Wagner Silva'),
  { img: 'work-letras-caixa', widths: [480, 960], ratio: 1, kind: 'Letras caixa', cat: 'Letreiros' },
  backdrop('cephas', 'Cephas'),
  { img: 'work-sede', widths: [640, 1280], ratio: 1672 / 941, kind: 'Sede Grupo PRO', cat: 'Fachadas', client: 'Brusque/SC' },
  backdrop('bigshark-embracon', 'Big Shark · Embracon'),
  { img: 'work-luminosos', widths: [480, 960], ratio: 1, kind: 'Luminoso', cat: 'Letreiros' },
  backdrop('ricas-de-sucesso', 'Ricas de Sucesso'),
  { img: 'work-adesivos', widths: [480, 960], ratio: 1, kind: 'Adesivos', cat: 'Adesivos' },
  backdrop('capebe', 'Capebe'),
  { img: 'work-totem', widths: [480, 960], ratio: 1080 / 1267, kind: 'Totem', cat: 'Letreiros' },
  backdrop('viapermuta', 'Via Permuta'),
  { img: 'work-frota', widths: [640, 1280], ratio: 1672 / 940, kind: 'Frota Grupo PRO', cat: 'Envelopamento' },
  backdrop('lotisa-dronespray', 'Lotisa Dronespray'),
];
