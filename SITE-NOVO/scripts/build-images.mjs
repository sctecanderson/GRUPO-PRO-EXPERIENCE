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
  ['obj-squeegee', 'proto/b64-05.webp', [900, 1600]],
  ['obj-vinyl-roll', 'proto/b64-06.webp', [900, 1600]],
  // lateral voltada para a direita (logo legível, sem espelhar)
  ['obj-truck-wrapped', 'proto/b64-10.webp', [720, 1440]],
  ['obj-truck-blank', 'gen/truck-blank.png', [720, 1440]],
  ['obj-car-top', 'proto/b64-12.webp', [270, 540]],
  ['tex-asphalt', 'gen/asphalt.png', [512]],
  // Produtos (Store) e institucional
  ['prod-backdrop', 'proto/foto-2.webp', [600, 1200]],
  ['prod-balcao', 'proto/foto-7.webp', [600, 1200]],
  ['prod-rollup', 'proto/foto-8.webp', [600, 1200]],
  ['prod-tecido', 'proto/foto-44.webp', [600, 1200]],
  ['prod-portamenu', 'proto/foto-18.webp', [600, 1200]],
  ['detail-estrutura', 'web/bk-prova-estrutura.png', [500, 1000]],
  ['team-socios', 'web/wp-socios.png', [500, 1000]],
  ['team-atendente', 'web/bk-atendente.png', [480, 960]],
  ['detail-bag', 'web/bk-prova-bag.webp', [400, 800]],
  ['detail-tecido', 'proto/foto-44.webp', [400, 800]],
  // Marca
  ['logo-grupopro', 'proto/b64-00.png', [525]],
];

const SRC = path.resolve('assets/src');

// Veículo "sem arte": troca as áreas verdes da arte por preto fosco, preservando o sombreamento.
async function makeBlankTruck() {
  const dst = path.join(SRC, 'gen/truck-blank.png');
  if (fs.existsSync(dst)) return;
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const { data, info } = await sharp(path.join(SRC, 'proto/b64-10.webp')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const N = W * H;
  // 1) máscara da arte verde (inclui bordas suavizadas)
  let mask = new Uint8Array(N);
  for (let p = 0; p < N; p++) {
    const i = p * 4, r = data[i], g = data[i + 1], b = data[i + 2];
    const yy = p / W, xx = p % W;
    if ((yy > H * 0.37 || (xx < W * 0.5 && yy > H * 0.26)) && data[i + 3] > 10 && g - r > 6 && g > 30 && b > r) mask[p] = 1;
  }
  // 2) dilata 3px para engolir o antialias
  for (let pass = 0; pass < 3; pass++) {
    const m2 = mask.slice();
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const p = y * W + x;
      if (!mask[p] && (mask[p - 1] || mask[p + 1] || mask[p - W] || mask[p + W])) m2[p] = 1;
    }
    mask = m2;
  }
  // 3) preenche com a média ponderada da pintura ao redor (inpainting por blur normalizado)
  const ch = [0, 1, 2].map((c) => Float32Array.from({ length: N }, (_, p) => (mask[p] || data[p * 4 + 3] < 200 ? 0 : data[p * 4 + c])));
  const w = Float32Array.from({ length: N }, (_, p) => (mask[p] || data[p * 4 + 3] < 200 ? 0 : 1));
  const box = (src, r) => {
    const tmp = new Float32Array(N), out = new Float32Array(N);
    for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x < W; x++) { if (x + r < W) s += src[y * W + x + r]; if (x - r - 1 >= 0) s -= src[y * W + x - r - 1]; if (x >= 0) tmp[y * W + x] = s; } }
    for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y < H; y++) { if (y + r < H) s += tmp[(y + r) * W + x]; if (y - r - 1 >= 0) s -= tmp[(y - r - 1) * W + x]; if (y >= 0) out[y * W + x] = s; } }
    return out;
  };
  const blurW = box(box(w, 9), 9);
  const blurC = ch.map((c) => box(box(c, 9), 9));
  for (let p = 0; p < N; p++) {
    if (!mask[p]) continue;
    const n = blurW[p] || 1;
    const grain = (Math.random() - 0.5) * 3;
    for (let c = 0; c < 3; c++) data[p * 4 + c] = Math.max(0, Math.min(255, Math.round(blurC[c][p] / n + grain)));
  }
  await sharp(data, { raw: info }).png().toFile(dst);
}

await makeBlankTruck();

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
