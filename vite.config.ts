import { defineConfig, loadEnv, type Plugin } from 'vite';
import { resolve } from 'node:path';
import { backdrop, balcao } from './src/content/valores.ts';

/** sitemap.xml e robots.txt gerados no build a partir de VITE_SITE_URL (domínio definitivo em .env.production) */
function seoFiles(site: string): Plugin {
  return {
    name: 'seo-files',
    apply: 'build',
    generateBundle() {
      const today = new Date().toISOString().slice(0, 10);
      this.emitFile({
        type: 'asset', fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${site}/</loc><lastmod>${today}</lastmod></url>\n  <url><loc>${site}/valores/</loc><lastmod>${today}</lastmod></url>\n</urlset>\n`,
      });
      this.emitFile({
        type: 'asset', fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\nDisallow: /404.html\n\nSitemap: ${site}/sitemap.xml\n`,
      });
    },
  };
}

/** Dados estruturados da página /valores/, gerados da mesma fonte de preços (src/content/valores.ts) */
function valoresLd(site: string): Plugin {
  const seller = { '@type': 'Organization', name: 'Grupo PRO Comunicação Visual', url: `${site}/` };
  const prices = backdrop.map((m) => m.offer.avista);
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product', name: 'Backdrop PRO', brand: { '@type': 'Brand', name: 'Grupo PRO' },
        description: 'Estrutura pantográfica de alumínio retrátil com tecido Oxford personalizado sem emendas e bag de transporte.',
        image: `${site}/img/store-backdrop-960.webp`,
        offers: {
          '@type': 'AggregateOffer', priceCurrency: 'BRL', offerCount: backdrop.length,
          lowPrice: Math.min(...prices).toFixed(2), highPrice: Math.max(...prices).toFixed(2), seller,
        },
      },
      {
        '@type': 'Product', name: 'Balcão PRO', brand: { '@type': 'Brand', name: 'Grupo PRO' },
        description: 'Balcão portátil em metal dobrável, tampo em MDF preto e impressão personalizada em Oxford HD.',
        image: `${site}/img/store-balcao-960.webp`,
        offers: { '@type': 'Offer', priceCurrency: 'BRL', price: balcao.avulso.avista.toFixed(2), seller },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Grupo PRO', item: `${site}/` },
          { '@type': 'ListItem', position: 2, name: 'Valores', item: `${site}/valores/` },
        ],
      },
    ],
  };
  return {
    name: 'valores-ld',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.path.startsWith('/valores/')) return html;
        return html.replace('</head>', `  <script type="application/ld+json">${JSON.stringify(ld)}</script>\n</head>`);
      },
    },
  };
}

/** /valores, /rodrigo e /nikolas (sem barra) → com barra no dev e no preview, como o Cloudflare Pages faz em produção */
const slash = (req: { url?: string }, res: { statusCode: number; setHeader: (k: string, v: string) => void; end: () => void }, next: () => void) => {
  const page = /^\/(valores|rodrigo|nikolas)(?=\?|$)/.exec(req.url ?? '')?.[0];
  if (page) {
    res.statusCode = 308; res.setHeader('Location', req.url!.replace(page, `${page}/`)); res.end(); return;
  }
  next();
};
const trailingSlash: Plugin = {
  name: 'valores-trailing-slash',
  configureServer: (server) => { server.middlewares.use(slash); },
  configurePreviewServer: (server) => { server.middlewares.use(slash); },
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const site = (env.VITE_SITE_URL || '').replace(/\/$/, '');
  return {
    plugins: [seoFiles(site), valoresLd(site), trailingSlash],
    build: {
      target: 'es2022',
      assetsInlineLimit: 0,
      rollupOptions: {
        input: {
          main: resolve(import.meta.dirname, 'index.html'),
          privacidade: resolve(import.meta.dirname, 'privacidade.html'),
          notfound: resolve(import.meta.dirname, '404.html'),
          valores: resolve(import.meta.dirname, 'valores/index.html'),
          rodrigo: resolve(import.meta.dirname, 'rodrigo/index.html'),
          nikolas: resolve(import.meta.dirname, 'nikolas/index.html'),
        },
      },
    },
    server: { host: '127.0.0.1', port: 5173 },
  };
});
