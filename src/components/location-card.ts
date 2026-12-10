import { site } from '../content/site';
import { picture } from '../lib/media';

/**
 * Cartão de localização para o canto direito do rodapé.
 * Usa arte otimizada local (AVIF/WebP), sem iframe nem API externa: o Google Maps só abre ao clicar.
 */
export function locationCardHtml(): string {
  const img = picture({
    name: 'mapa-localizacao',
    widths: [480, 960],
    sizes: '(max-width: 767px) 280px, 268px',
    alt: 'Mapa de localização do Grupo PRO Comunicação Visual em Brusque/SC, com referências próximas: SC-486, Havan (Estátua da Liberdade), Senac Brusque e McDonald’s. Clique para abrir no Google Maps.',
    width: 960,
    height: 438,
    className: 'ftr-loc__img',
  });
  return `<a class="ftr-loc" href="${site.mapsUrl}" target="_blank" rel="noopener noreferrer" aria-label="Ver localização do Grupo PRO em Brusque/SC no Google Maps (abre em nova aba)">${img}</a>`;
}
