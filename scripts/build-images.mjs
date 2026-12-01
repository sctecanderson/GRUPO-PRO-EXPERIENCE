// Gera AVIF + WebP responsivos em public/img a partir de assets/src.
// Uso: npm run images  (pula o que já está atualizado; regenera se a foto original for mais nova)
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('public/img');
fs.mkdirSync(OUT, { recursive: true });

/** [nome de saída, origem, larguras, opções] */
const jobs = [
  // Portfólio (trabalhos reais publicados pelo Grupo PRO)
  ...['ademicon', 'auto-prime', 'bigshark-embracon', 'capebe', 'cephas', 'lotisa-dronespray', 'ricas-de-sucesso', 'viapermuta', 'wagner-silva']
    .map((n) => [`work-${n}`, `web/bk-${n}.jpg`, [480, 900]]),
  ...['adesivos', 'envelopamento', 'fachada-comercial', 'letras-caixa', 'luminosos', 'totem']
    .map((n) => [`work-${n}`, `web/wp-${n}.jpg`, [480, 960]]),
  ['work-sede', 'proto/foto-47.webp', [640, 1280]],
  ['work-frota', 'web/bk-frota.png', [640, 1280]],
  // Objetos recortados (fundo transparente)
  ['obj-squeegee', 'proto/b64-05.webp', [1600]],
  ['obj-vinyl-roll', 'proto/b64-06.webp', [1671]], // 1671 = resolução original (nitidez máxima)
  // lateral voltada para a direita: fotos do cliente normalizadas no mesmo canvas 2400×800 (scripts/normalize-vehicle.mjs)
  ['obj-truck-wrapped', 'vehicle/montana-envelopada.png', [720, 1440, 2400]],
  ['obj-truck-blank', 'vehicle/montana-preta.png', [1440, 2400]],
  ['obj-car-top', 'proto/b64-12.webp', [540]],
  // vista 3/4 alta (troca lateral → superior na transição para a pista)
  ['obj-car-mid', 'proto/b64-11.webp', [1000]],
  ['tex-asphalt', 'gen/asphalt.png', [512]],
  // Institucional
  ['detail-estrutura', 'web/bk-prova-estrutura.png', [500, 1000]],
  ['team-socios', 'web/wp-socios.png', [500, 1000]],
  ['team-atendente', 'web/bk-atendente.png', [480, 960]],
  ['detail-bag', 'web/bk-prova-bag.webp', [400, 800]],
  ['detail-tecido', 'proto/foto-44.webp', [400, 800]],
  // Grupo PRO Store (fotos oficiais de estúdio, 1:1, fundo gelo) — principal + segunda imagem
  ...['backdrop', 'backdrop-verso', 'balcao', 'balcao-estrutura', 'display', 'display-detalhes', 'quadro-dust2', 'quadro-dust2-ambiente',
    'quadro-mirage', 'quadro-mirage-ambiente', 'rollup', 'rollup-bolsa', 'tecido', 'tecido-velcro']
    .map((n) => [`store-${n}`, `store/${n}.png`, [480, 960]]),
  // composição do kit (PNG transparente enviado pelo cliente; margem transparente aparada) → hero da página /valores/
  // gerado por: sharp(origem).trim() + 1,5% de respiro; larguras 800 e 1318 (resolução útil máxima)
  ['kit-backdrop-pro', 'store/kit-backdrop-pro.webp', [800, 1318]],
  // categorias (círculos)
  ...['letras', 'quadros', 'backdrop', 'adesivos', 'banners'].map((n) => [`store-cat-${n}`, `store/cat-${n}.png`, [160, 320]]),
  // Marca
  ['logo-grupopro', 'proto/b64-00.png', [525]],
];

const SRC = path.resolve('assets/src');

// Textura de asfalto (ruído fino, tileável o suficiente em 512px)
{
  const dst = path.join(SRC, 'gen/asphalt.png');
  if (!fs.existsSync(dst)) {
    await sharp({ create: { width: 512, height: 512, channels: 3, noise: { type: 'gaussian', mean: 34, sigma: 9 } } })
      .blur(0.6).png().toFile(dst);
  }
}

for (const [name, src, widths] of jobs) {
  const input = path.join(SRC, src);
  for (const w of widths) {
    for (const fmt of ['avif', 'webp']) {
      const out = path.join(OUT, `${name}-${w}.${fmt}`);
      // regenera quando a foto original for trocada (mais nova que a versão otimizada)
      if (fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(input).mtimeMs) continue;
      let p = sharp(input).resize({ width: w, withoutEnlargement: true });
      p = fmt === 'avif' ? p.avif({ quality: 52, effort: 5 }) : p.webp({ quality: 78, effort: 5 });
      await p.toFile(out);
    }
  }
  const meta = await sharp(input).metadata();
  console.log(`${name.padEnd(24)} ${meta.width}x${meta.height}`);
}
