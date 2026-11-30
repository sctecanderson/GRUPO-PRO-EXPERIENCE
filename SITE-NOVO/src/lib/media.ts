const BASE = `${import.meta.env.BASE_URL}img/`;

interface PictureOpts {
  name: string;
  widths: number[];
  sizes: string;
  alt: string;
  className?: string;
  eager?: boolean;
  width?: number;
  height?: number;
}

/** <picture> com AVIF + WebP responsivos gerados por scripts/build-images.mjs */
export function picture(o: PictureOpts): string {
  const set = (ext: string) => o.widths.map((w) => `${BASE}${o.name}-${w}.${ext} ${w}w`).join(', ');
  const fallback = `${BASE}${o.name}-${o.widths[o.widths.length - 1]}.webp`;
  const dims = o.width && o.height ? ` width="${o.width}" height="${o.height}"` : '';
  return `<picture>
    <source type="image/avif" srcset="${set('avif')}" sizes="${o.sizes}">
    <source type="image/webp" srcset="${set('webp')}" sizes="${o.sizes}">
    <img src="${fallback}" alt="${o.alt}"${dims} class="${o.className ?? ''}" decoding="async" ${o.eager ? 'fetchpriority="high"' : 'loading="lazy"'}>
  </picture>`;
}

export const imgUrl = (name: string, w: number, ext: 'webp' | 'avif' = 'webp') => `${BASE}${name}-${w}.${ext}`;
