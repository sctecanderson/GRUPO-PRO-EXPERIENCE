// Normaliza as duas fotos laterais do veículo (fornecidas pelo cliente) num canvas comum 2400×800 (3:1),
// alinhadas por medição: cubos das rodas (emblemas) + ajuste de silhueta. Originais preservados em assets/src/vehicle/*-original.webp.
// Uso: node scripts/normalize-vehicle.mjs  → gera assets/src/vehicle/montana-preta.png e montana-envelopada.png
import sharp from 'sharp';

const DIR = 'assets/src/vehicle/';
const CW = 2400, CH = 800;
// preto (referência): canvas = SB * px + (OX, OY); base dos pneus (y 771) na linha de contato 0,965 × 800
const SB = 1.18;
const OX = (CW - (1751 - 16) * SB) / 2 - 16 * SB;
const OY = 0.965 * CH - 771 * SB;
// envelopado → preto: xw = SX·xb + TX, yw = SY·yb + TY (melhor ajuste de silhueta; diferença de escala 0,8%)
const SX = 1.058, SY = 1.05, TX = 65, TY = -123;

const blank = await sharp(`${DIR}montana-preta-original.webp`).resize(Math.round(1774 * SB), Math.round(887 * SB), { kernel: 'lanczos3' }).png().toBuffer();
const ww = Math.round((2000 * SB) / SX), wh = Math.round((667 * SB) / SY);
const wrapped = await sharp(`${DIR}montana-envelopada-original.webp`).resize(ww, wh, { kernel: 'lanczos3', fit: 'fill' }).png().toBuffer();

const canvas = () => sharp({ create: { width: CW, height: CH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
// composite exige offsets ≥ 0: recorta o que sair do canvas
const place = async (buf, x, y) => {
  const m = await sharp(buf).metadata();
  const left = Math.round(x), top = Math.round(y);
  const ex = { left: Math.max(0, -left), top: Math.max(0, -top) };
  const w = Math.min(m.width - ex.left, CW - Math.max(0, left)), h = Math.min(m.height - ex.top, CH - Math.max(0, top));
  return { input: await sharp(buf).extract({ left: ex.left, top: ex.top, width: w, height: h }).toBuffer(), left: Math.max(0, left), top: Math.max(0, top) };
};
await canvas().composite([await place(blank, OX, OY)]).png().toFile(`${DIR}montana-preta.png`);
await canvas().composite([await place(wrapped, OX - (SB * TX) / SX, OY - (SB * TY) / SY)]).png().toFile(`${DIR}montana-envelopada.png`);

const hub = (x, y) => [((SB * x + OX) / CW * 100).toFixed(2) + '%', ((SB * y + OY) / CH * 100).toFixed(2) + '%'];
console.log('cubos (canvas %):', hub(415.1, 641.3), hub(1474.1, 640.4), 'raio do pneu / largura:', ((130 * SB) / CW).toFixed(4));
