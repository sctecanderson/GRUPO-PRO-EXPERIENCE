import { defineConfig, loadEnv, type Plugin } from 'vite';
import { resolve } from 'node:path';

/** sitemap.xml e robots.txt gerados no build a partir de VITE_SITE_URL (domínio definitivo em .env.production) */
function seoFiles(site: string): Plugin {
  return {
    name: 'seo-files',
    apply: 'build',
    generateBundle() {
      const today = new Date().toISOString().slice(0, 10);
      this.emitFile({
        type: 'asset', fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${site}/</loc><lastmod>${today}</lastmod></url>\n</urlset>\n`,
      });
      this.emitFile({
        type: 'asset', fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\nDisallow: /404.html\n\nSitemap: ${site}/sitemap.xml\n`,
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const site = (env.VITE_SITE_URL || '').replace(/\/$/, '');
  return {
    plugins: [seoFiles(site)],
    build: {
      target: 'es2022',
      assetsInlineLimit: 0,
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'index.html'),
          privacidade: resolve(__dirname, 'privacidade.html'),
          notfound: resolve(__dirname, '404.html'),
        },
      },
    },
    server: { host: '127.0.0.1', port: 5173 },
  };
});
