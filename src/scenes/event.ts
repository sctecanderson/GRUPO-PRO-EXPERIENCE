import pricing from '../content/pricing.json';
import { gsap, isMobile, reducedMotion } from '../lib/motion';
import { prepareRegistro } from '../lib/registro';
import { openLightbox } from './gallery';
import { picture } from '../lib/media';
import type { Work } from '../content/portfolio';

/** Fotos reais de apoio (miniaturas 1:1, ampliam no lightbox da galeria) */
const DETAILS: (Work & { pos: string })[] = [
  { img: 'detail-estrutura', widths: [500, 1000], ratio: 1, kind: 'Estrutura real de alumínio com as travas', cat: 'Eventos', pos: '50% 45%' },
  { img: 'detail-tecido', widths: [400, 800], ratio: 1, kind: 'Tecido Oxford personalizado', cat: 'Eventos', pos: '50% 50%' },
  { img: 'detail-bag', widths: [400, 800], ratio: 1, kind: 'Kit na bag de transporte, no porta-malas', cat: 'Eventos', pos: '50% 72%' },
];

/*
 * Backdrop PRO: abertura pantográfica com a geometria do produto real.
 * Treliça em X de alumínio, módulos de 75 × 75 cm: 150 a 450 cm de largura = 2 a 6 módulos; 225 cm de altura = 3 módulos.
 * Fechada, a estrutura é um feixe compacto; aberta, os X se estendem, as travas (click-lock) engatam
 * e o tecido sem emenda desce por cima. O scroll controla abertura, travas e tecido (ida e volta).
 */

const CELL_CM = 75;
const ROWS = 3;

export function initEvent() {
  const sec = document.querySelector<HTMLElement>('[data-event]')!;
  const frame = sec.querySelector<HTMLElement>('[data-frame]')!;
  const svg = sec.querySelector<SVGSVGElement>('[data-frame-svg]')!;
  const fabric = sec.querySelector<HTMLElement>('[data-fabric]')!;
  const sizesEl = sec.querySelector<HTMLElement>('[data-sizes]')!;
  const measure = sec.querySelector<HTMLElement>('[data-measure]')!;
  const title = sec.querySelector<HTMLElement>('[data-reg]')!;
  const thumbs = sec.querySelector<HTMLElement>('[data-event-thumbs]')!;
  thumbs.innerHTML = DETAILS.map((d, i) => `<button type="button" class="event__thumb" data-i="${i}" aria-label="Ampliar: ${d.kind}" style="--pos:${d.pos}">${picture({ name: d.img, widths: d.widths, sizes: '96px', alt: d.kind })}</button>`).join('');
  thumbs.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-i]');
    if (b) openLightbox(DETAILS, Number(b.dataset.i), b);
  });

  const st = { open: 0, lock: 0, fab: 0 };
  let size = pricing.sizes.find((s) => s.id === '300')!;

  sizesEl.innerHTML = pricing.sizes
    .map((s) => `<button type="button" role="radio" class="size" aria-checked="${s.id === size.id}" data-size="${s.id}">${s.width}<small>cm</small></button>`)
    .join('');

  const draw = () => {
    const cols = Math.round(size.width / CELL_CM);
    const rig = frame.parentElement!;
    // escala fixa (cm → px) para que os tamanhos sejam comparáveis entre si
    // desktop: a área do produto ganhou o recuo inferior (base alinhada ao botão); a escala desconta esse ganho para manter o tamanho
    const usableH = matchMedia('(min-width: 768px)').matches ? rig.clientHeight - innerHeight * 0.12 : rig.clientHeight;
    const pxcm = Math.max(0.2, Math.min((rig.clientWidth * 0.9) / 450, (usableH * 0.78) / 225));
    const cellOpen = CELL_CM * pxcm;
    // feixe fechado: módulos estreitos e baixos; aberto: 75 × 75 cm
    const cw = cellOpen * (0.07 + 0.93 * st.open);
    const chh = cellOpen * (0.42 + 0.58 * st.open);
    const W = cols * cw;
    const H = ROWS * chh;
    const pad = 8;
    // travas e pinos proporcionais ao módulo (não viram blocos em telas pequenas)
    const hub = Math.max(3, Math.min(10, cellOpen * 0.07));
    const pin = Math.max(1.4, Math.min(2.6, cellOpen * 0.02));
    const bar = Math.max(1.6, Math.min(3.4, cellOpen * 0.026));
    frame.style.width = `${cols * cellOpen}px`;
    frame.style.height = `${ROWS * cellOpen}px`;
    svg.setAttribute('viewBox', `${-pad} ${-pad} ${cols * cellOpen + pad * 2} ${ROWS * cellOpen + pad * 2}`);
    // ancorado no chão, centralizado
    const ox = (cols * cellOpen - W) / 2;
    const oy = ROWS * cellOpen - H;
    let bars = '';
    let hubs = '';
    let pins = '';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < cols; c++) {
        const x0 = ox + c * cw, y0 = oy + r * chh, x1 = x0 + cw, y1 = y0 + chh;
        bars += `M${x0},${y0}L${x1},${y1}M${x1},${y0}L${x0},${y1}`;
        pins += `<circle cx="${(x0 + x1) / 2}" cy="${(y0 + y1) / 2}" r="${pin}"/>`;
      }
    }
    for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= cols; c++) {
      hubs += `<rect x="${ox + c * cw - hub / 2}" y="${oy + r * chh - hub / 2}" width="${hub}" height="${hub}" rx="${hub / 4}"/>`;
    }
    // barras de trava horizontais (aparecem no engate)
    let locks = '';
    for (let r = 0; r <= ROWS; r++) locks += `M${ox},${oy + r * chh}L${ox + W},${oy + r * chh}`;
    svg.innerHTML = `
      <defs>
        <linearGradient id="alu" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#f1f4f3"/><stop offset=".45" stop-color="#b9c1be"/><stop offset="1" stop-color="#e2e7e5"/>
        </linearGradient>
      </defs>
      <path d="${locks}" stroke="url(#alu)" stroke-width="${bar * 0.9}" fill="none" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1 - st.lock}" opacity="${st.lock > 0 ? 1 : 0}"/>
      <path d="${bars}" stroke="url(#alu)" stroke-width="${bar}" stroke-linecap="round" fill="none"/>
      <g fill="#7d8784">${pins}</g>
      <g fill="${st.lock > 0.6 ? '#5ce5bb' : '#d7dddb'}" stroke="#5f6966" stroke-width="1">${hubs}</g>`;
    fabric.style.clipPath = `inset(0 0 ${(1 - st.fab) * 100}% 0)`;
    measure.textContent = `${size.width} × ${size.height} cm · ${cols} × ${ROWS} módulos`;
  };

  sizesEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-size]');
    if (!b) return;
    size = pricing.sizes.find((s) => s.id === b.dataset.size)!;
    sizesEl.querySelectorAll('[data-size]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    draw();
    if (!reducedMotion()) gsap.fromTo(frame, { scale: 0.97 }, { scale: 1, duration: 0.6, ease: 'power3.out' });
    document.dispatchEvent(new CustomEvent('size:change', { detail: size.id }));
  });
  // setas também trocam o tamanho (padrão de radiogroup)
  sizesEl.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const btns = Array.from(sizesEl.querySelectorAll<HTMLButtonElement>('[data-size]'));
    const i = btns.findIndex((b) => b.dataset.size === size.id) + (e.key === 'ArrowRight' ? 1 : -1);
    const b = btns[(i + btns.length) % btns.length];
    b.focus();
    b.click();
  });

  // ---- vídeo de montagem (carrega só ao abrir)
  const vmodal = document.querySelector<HTMLDialogElement>('[data-video]')!;
  const video = vmodal.querySelector<HTMLVideoElement>('[data-video-el]')!;
  sec.querySelector('[data-video-open]')!.addEventListener('click', () => { vmodal.showModal(); video.play().catch(() => {}); });
  vmodal.querySelector('[data-video-close]')!.addEventListener('click', () => vmodal.close());
  vmodal.addEventListener('close', () => video.pause());
  vmodal.addEventListener('click', (e) => { if (e.target === vmodal) vmodal.close(); });

  if (reducedMotion()) {
    Object.assign(st, { open: 1, lock: 1, fab: 1 });
    draw();
    addEventListener('resize', draw);
    return;
  }

  const { lines, ghosts } = prepareRegistro(title);
  gsap.set(lines, { opacity: 0, yPercent: 30 });
  draw();

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom bottom', scrub: isMobile() ? 0.85 : 0.6, invalidateOnRefresh: true, onRefresh: draw },
  });
  lines.forEach((line, i) => {
    const [c, m] = ghosts[i];
    tl.to(line, { opacity: 1, yPercent: 0, duration: 0.06, ease: 'power2.out' }, 0)
      .fromTo(c, { x: '-0.045em', opacity: 0.5 }, { x: 0, opacity: 0, duration: 0.08 }, 0)
      .fromTo(m, { x: '0.045em', opacity: 0.5 }, { x: 0, opacity: 0, duration: 0.08 }, 0);
  });
  // estado inicial explícito: com stagger, from() só esconde o primeiro item antes de ele começar
  const intro = sec.querySelectorAll('.event__lede, .sizes, .event__measure');
  const specs = sec.querySelectorAll('.event__specs li, .event__thumbs');
  const outro = sec.querySelectorAll('[data-event-ctas]');
  gsap.set([intro, specs, outro], { opacity: 0, y: 22 });
  tl.to(intro, { opacity: 1, y: 0, duration: 0.06, stagger: 0.02 }, 0.03)
    .to(outro, { opacity: 1, y: 0, duration: 0.07, ease: 'power2.out' }, 0.06)
    .to(st, { open: 1, duration: 0.4, ease: 'power2.inOut', onUpdate: draw }, 0.1)
    .to(st, { lock: 1, duration: 0.1, onUpdate: draw }, 0.5)
    .to(st, { fab: 1, duration: 0.22, ease: 'power1.inOut', onUpdate: draw }, 0.62)
    .to(specs, { opacity: 1, y: 0, duration: 0.06, stagger: 0.025 }, 0.72)
    .to({}, { duration: 0.06 });

  addEventListener('resize', draw);
}
