// Gera favicon, apple-touch-icon e imagem Open Graph (1200×630) a partir dos assets reais da marca.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('public');
const logo = path.resolve('assets/src/proto/b64-00.png'); // logo horizontal 525×141

// símbolo (triângulo) = recorte quadrado à esquerda da logo
const mark = await sharp(logo).extract({ left: 0, top: 0, width: 102, height: 141 }).trim().toBuffer(); // 102px = espaço vazio entre o símbolo e o texto
const icon = async (size, pad, file, bg = '#0b0d0c') => {
  const inner = Math.round(size * (1 - pad * 2));
  const m = await sharp(mark).resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: bg } })
    .composite([{ input: m, gravity: 'center' }]).png().toFile(path.join(OUT, file));
};
await icon(32, 0.12, 'favicon-32.png');
await icon(180, 0.18, 'apple-touch-icon.png');
await icon(512, 0.2, 'icon-512.png');

// Open Graph: fundo do site, luz verde, veículo real envelopado, logo e manchete aprovada
const W = 1200, H = 630;
const bg = Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs><radialGradient id="g" cx="78%" cy="62%" r="60%"><stop offset="0" stop-color="#5ce5bb" stop-opacity=".22"/><stop offset="1" stop-color="#5ce5bb" stop-opacity="0"/></radialGradient></defs>
  <rect width="100%" height="100%" fill="#0b0d0c"/><rect width="100%" height="100%" fill="url(#g)"/>
  <text x="64" y="250" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="64" fill="#f4f6f5" letter-spacing="-1">TRANSFORMAMOS</text>
  <text x="64" y="322" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="64" fill="#f4f6f5" letter-spacing="-1">IDEIAS EM</text>
  <text x="64" y="394" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="64" fill="#5ce5bb" letter-spacing="-1">PRESENÇA.</text>
  <text x="64" y="570" font-family="Arial, sans-serif" font-size="22" fill="#8f9994">Comunicação visual · Brusque/SC</text>
</svg>`);
const truck = await sharp(path.resolve('assets/src/proto/b64-10.webp')).resize(720).toBuffer();
const lg = await sharp(logo).resize(260).toBuffer();
await sharp(bg).composite([
  { input: truck, left: 470, top: 360 },
  { input: lg, left: 64, top: 64 },
]).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(OUT, 'og-image.jpg'));
console.log('meta ok');
