import { services, arrival } from '../content/services';
import { works } from '../content/portfolio';
import { stats } from '../content/site';
import { picture } from '../lib/media';
import { gsap, reducedMotion } from '../lib/motion';
import { CONTACT, TIRE_R, handoffPose } from '../lib/journey';
import { reportTravel } from '../lib/speedo';

/*
 * Pista — começa exatamente na pose em que a cena do veículo termina (lib/journey) e
 * reproduz a transição do protótipo original (REFERENCIA-ORIGINAL/js/main.js, renderRoad):
 *
 *  ABERTURA (unidades INTRO)
 *    0.00–0.30  área branca em cima, preta embaixo; o carro lateral diminui e a divisão sobe
 *    0.00–0.74  carro anda para a direita apoiado na divisão, rodas girando;
 *               "Nossos serviços" (gelo, baixo contraste) corre atrás dele na área branca;
 *               textos atravessam a área preta da direita para a esquerda (3 blocos)
 *    0.74–0.93  (depois do último texto) a área preta se estreita até virar a pista horizontal (marcações aparecem);
 *               vista lateral → 3/4 → superior (troca única, sem sobreposição)
 *    0.86–1.00  a pista desenhada assume no lugar da faixa
 *  PISTA (unidades MAIN, timeline aprovada, só deslocada)
 *    0.00–0.80  o carro segue para a direita, faz a curva para baixo e desce; a área branca
 *               se dissolve no fundo escuro durante a curva; paradas dos serviços
 *    0.80–1.00  sede; rolo grande cobre a pista e revela a galeria
 */

/** Rolo na foto (assets/src/proto/b64-06, 1671×941): cilindro em ~0,311–0,413 da largura; antebraço à direita até a borda.
 *  O material sai pelas costas do rolo (lado esquerdo) quando ele corre para a direita. */
const ROLL_BACK = 0.325;
const ROLL_AR = 1671 / 941;
/** faixa só do cilindro (mesma foto), alongada na vertical por trás da mão: o rolo cobre a altura toda
 *  sem precisar ampliar a mão. Colunas da foto: */
const CORE_X0 = 0.312;
const CORE_X1 = 0.414;
/** mão/braço 27% menores que a versão anterior (que ampliava a foto até o rolo cobrir a tela) */
const HAND_SCALE = 0.73;

/** Comprimento (em vh de rolagem) da abertura e da pista; somados = altura da seção − 100vh (road.css) */
const UNITS = { desktop: { intro: 620, main: 840 }, mobile: { intro: 580, main: 660 } };
/** faixa preta → pista e vista lateral → superior: só depois do último texto */
/** altura das maiúsculas da Archivo em relação ao corpo (dimensiona "Nossos serviços") */
const CAP = 0.72;
const M0 = 0.78;
const M1 = 0.94;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const easeOut = (v: number) => 1 - (1 - clamp01(v)) ** 3;
const easeIn = (v: number) => clamp01(v) ** 3;

interface Pt { x: number; y: number; d: number }

function samplePath(fn: (t: number) => { x: number; y: number }, steps: number, into: Pt[]) {
  for (let i = into.length ? 1 : 0; i <= steps; i++) {
    const p = fn(i / steps);
    const last = into[into.length - 1];
    const d = last ? last.d + Math.hypot(p.x - last.x, p.y - last.y) : 0;
    into.push({ x: p.x, y: p.y, d });
  }
}

const bez = (a: number, b: number, c: number, d: number, t: number) =>
  (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;

function pointAt(pts: Pt[], d: number) {
  let lo = 0, hi = pts.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m].d < d) lo = m; else hi = m; }
  const a = pts[lo], b = pts[hi];
  const t = b.d > a.d ? (d - a.d) / (b.d - a.d) : 0;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, ang: Math.atan2(b.y - a.y, b.x - a.x) };
}

export function initRoad() {
  const sec = document.querySelector<HTMLElement>('[data-road]')!;
  const stage = sec.querySelector<HTMLElement>('[data-road-stage]')!;
  const view = sec.querySelector<HTMLElement>('[data-road-view]')!;
  const world = sec.querySelector<HTMLElement>('[data-world]')!;
  const svg = sec.querySelector<SVGSVGElement>('[data-road-svg]')!;
  const stationsEl = sec.querySelector<HTMLElement>('[data-stations]')!;
  const carEl = sec.querySelector<HTMLElement>('[data-road-car]')!;
  const sideEl = sec.querySelector<HTMLElement>('[data-road-side]')!;
  const midEl = sec.querySelector<HTMLElement>('[data-road-mid]')!;
  const paper = sec.querySelector<HTMLElement>('[data-road-paper]')!;
  const band = sec.querySelector<HTMLElement>('[data-road-band]')!;
  const big = sec.querySelector<HTMLElement>('[data-road-big]')!;
  const glow = sec.querySelector<HTMLElement>('[data-road-glow]')!;
  const index = sec.querySelector<HTMLElement>('[data-road-index]')!;
  const reveal = sec.querySelector<HTMLElement>('[data-reveal]')!;
  const shade = sec.querySelector<HTMLElement>('[data-reveal-shade]')!;
  const roll = sec.querySelector<HTMLElement>('[data-roll]')!;
  const core = sec.querySelector<HTMLElement>('[data-roll-core]')!;

  // ---- conteúdo (texto real no DOM, acessível mesmo sem animação)
  const stops = [...services.map((s, i) => ({ ...s, n: String(i + 1).padStart(2, '0') })), { ...arrival, n: '', brand: undefined }];
  stationsEl.innerHTML = stops
    .map((s, i) => {
      const last = i === stops.length - 1;
      const media = s.img
        ? `<div class="station__media">${picture({ name: s.img, widths: s.widths!, sizes: '(max-width: 767px) 64vw, 30vw', alt: s.title })}</div>`
        : `<div class="station__media station__media--type" style="--c:${s.brand?.color}"><span>${s.brand?.name}</span></div>`;
      const brand = s.brand ? `<span class="station__brand" style="--c:${s.brand.color}">${s.brand.name}</span>` : '';
      return `<article class="station ${i % 2 ? 'station--r' : 'station--l'} ${last ? 'station--arrival' : ''}" data-station>
        ${media}
        <div class="station__txt">
          ${s.n ? `<span class="station__n">${s.n}</span>` : '<span class="station__n">Chegada</span>'}
          <h3>${s.title}</h3>
          <p>${s.text}</p>
          ${brand}
        </div>
      </article>`;
    })
    .join('');
  index.innerHTML = services.map((s, i) => `<li data-i="${i}"><span>${String(i + 1).padStart(2, '0')}</span>${s.title}</li>`).join('');

  const pics = [works[1], works[3], works[0]];
  sec.querySelector('[data-reveal-photos]')!.innerHTML = pics
    .map((w, i) => `<figure class="reveal__ph reveal__ph--${i}">${picture({ name: w.img, widths: w.widths, sizes: '(max-width: 767px) 60vw, 26vw', alt: w.client ? `${w.kind} para ${w.client}` : w.kind })}</figure>`)
    .join('');

  // contadores: só números confirmados (src/content/site.ts); valor final também em texto para leitores de tela
  const fmt = new Intl.NumberFormat('pt-BR');
  sec.querySelectorAll<HTMLElement>('[data-stat]').forEach((dl) => {
    const s = stats[Number(dl.dataset.stat)];
    if (!s || s.value === null) { dl.remove(); return; } // sem valor confirmado: momento não aparece
    dl.innerHTML = `<dt><span aria-hidden="true">${s.prefix ?? ''}</span><span data-count="${s.value}" aria-hidden="true">${fmt.format(s.value)}</span><span class="sr">${s.prefix === '+' ? 'mais de ' : ''}${fmt.format(s.value)}</span></dt><dd>${s.label}</dd>`;
  });
  // momentos da faixa preta, na ordem do DOM: envelopamento, serviços, contadores, encerramento
  const blocks = Array.from(sec.querySelectorAll<HTMLElement>('[data-blk]'));

  if (reducedMotion()) return;

  // palco só aparece quando a seção encosta no topo: até lá a cena do veículo (pose de passagem idêntica) está fixa por baixo
  const live = () => stage.classList.toggle('is-live', scrollY >= sec.offsetTop - 1);

  const stationEls = Array.from(stationsEl.querySelectorAll<HTMLElement>('[data-station]'));
  const indexEls = Array.from(index.querySelectorAll<HTMLElement>('li'));

  /** janelas [entra, entrou, sai, saiu] de cada momento na abertura (fração da abertura): divididas igualmente
   *  antes da troca de perspectiva (M0), um momento por vez, sem sobreposição */
  const SPAN = M0 - 0.03;
  const WIN = blocks.map((_, i) => {
    const L = SPAN / blocks.length;
    const a = 0.012 + i * L;
    return [a, a + L * 0.22, a + L * 0.8, a + L * 0.96];
  });

  const mm = gsap.matchMedia();
  mm.add({ desktop: '(min-width: 768px)', mobile: '(max-width: 767px)' }, (ctx) => {
    const mobile = !!ctx.conditions?.mobile;
    const U = UNITS[mobile ? 'mobile' : 'desktop'];
    sec.dataset.rollAt = String((U.intro + 0.84 * U.main) / (U.intro + U.main));
    sec.dataset.introFrac = String(U.intro / (U.intro + U.main)); // usado pelos testes para mirar a pista aprovada
    // paradas andam junto com o mundo; recolocadas a cada troca de breakpoint (a limpeza do contexto anterior as devolve ao palco)
    world.appendChild(stationsEl);
    let pts: Pt[] = [];
    let total = 1;
    let stopY: number[] = [];
    let geo = { vw: 0, vh: 0, R: 0, worldH: 0, carW: 0, y0: 0 };
    let dArr = 0.9; // fração do percurso até a sede
    let d0 = 0; // fração do percurso onde a abertura entrega o carro
    let dCe = 0; // fim da curva (px)
    let dCs = 0; // início da curva (px)
    let camX0 = 0; // deslocamento horizontal da câmera na entrega (só no celular, onde a pista vertical fica à esquerda)
    let intro = { w2: 0, div2: 0, xEnd: 0 };
    const st = { u: 0, t: 0, t2: 0, roll: 0, rise: 0 };

    const build = () => {
      const vw = stage.clientWidth;
      const vh = stage.clientHeight;
      const R = mobile ? Math.max(76, vw * 0.22) : Math.min(260, Math.max(150, vw * 0.15));
      const cx = mobile ? vw * 0.17 : vw * 0.5;
      const A = mobile ? vw * 0.025 : vw * 0.05;
      const gap = vh * (mobile ? 0.6 : 0.82); // no celular as paradas ficam próximas: sempre há um serviço ao lado da pista
      const y0 = vh * 0.42;
      const yS = y0 + vh * 0.34; // início do trecho vertical
      stopY = stops.map((_, i) => yS + vh * (mobile ? 0.12 : 0.5) + i * gap);
      // a pista continua depois da sede: nada termina antes de o rolo cobrir a cena
      const yEnd = stopY[stopY.length - 1] + vh * 1.6;
      const worldH = yEnd + vh * 0.5;

      // entrega da abertura: carro (vista superior) indo para a direita na pista horizontal
      intro = mobile
        ? { w2: vw * 0.56, div2: vh * 0.4, xEnd: vw * 0.5 }
        : { w2: Math.min(vw * 0.27, 480), div2: vh * 0.46, xEnd: vw * 0.45 };
      const rc = mobile ? Math.max(vw * 0.16, R * 1.15) : vw * 0.16; // raio da curva para a direita
      const xC = cx - rc;
      // na entrega a curva ainda está fora do quadro (à direita): faixa e pista desenhada são idênticas na tela
      // inteira e a troca é invisível. A curva entra pela direita com o avanço do carro e a câmera volta ao
      // enquadramento da pista vertical enquanto ele faz a curva.
      const xw = xC - vw * (mobile ? 0.62 : 0.68);
      camX0 = intro.xEnd - xw;

      pts = [];
      // reta horizontal (da esquerda para a direita): continuação da faixa preta da abertura
      samplePath((t) => ({ x: xw - vw * 1.6 + (xC - (xw - vw * 1.6)) * t, y: y0 }), 80, pts);
      // curva para a direita, descendo
      samplePath((t) => ({
        x: bez(xC, cx, cx, cx, t),
        y: bez(y0, y0, y0 + vh * 0.08, yS, t),
      }), 40, pts);
      // descida em S suave, afastando-se do lado da foto
      const steps = Math.ceil((yEnd - yS) / 8);
      samplePath((t) => {
        const y = yS + (yEnd - yS) * t;
        const k = (y - stopY[0]) / gap;
        const env = Math.min(1, (y - yS) / (vh * 0.4));
        // no ponto de cada parada a pista se afasta do lado da foto
        return { x: cx + A * env * Math.sin((k + 0.5) * Math.PI), y };
      }, steps, pts);
      total = pts[pts.length - 1].d;
      const lastY = stopY[stopY.length - 1];
      dArr = (pts.find((p) => p.y >= lastY) ?? pts[pts.length - 1]).d / total;
      d0 = (pts.find((p) => p.x >= xw) ?? pts[0]).d / total;
      dCe = (pts.find((p) => p.y >= yS) ?? pts[0]).d;
      dCs = (pts.find((p) => p.x >= xC) ?? pts[0]).d;

      // desenho da pista
      const d = 'M' + pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L');
      svg.setAttribute('viewBox', `0 0 ${vw} ${worldH}`);
      svg.setAttribute('width', String(vw));
      svg.setAttribute('height', String(worldH));
      // área branca no mesmo SVG da pista: contorna a borda externa da reta e da curva (sem recorte retangular)
      const half = (R + 22) / 2;
      // segue a borda externa até bem abaixo do início da descida (some por completo antes disso)
      const iS = pts.findIndex((p) => p.y >= yS + vh * 1.2);
      const outer: string[] = [];
      for (let i = 0; i <= iS; i += 2) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
        outer.push(`${(pts[i].x + (dy / l) * half).toFixed(1)},${(pts[i].y - (dx / l) * half).toFixed(1)}`);
      }
      const xL = pts[0].x - vw;
      const xR = vw * 3;
      const paperD = `M${xL},${-vh * 2}L${xL},${(y0 - half).toFixed(1)}L${outer.join('L')}L${xR},${(yS + vh * 1.2).toFixed(1)}L${xR},${-vh * 2}Z`;
      svg.innerHTML = `
        <path d="${paperD}" fill="#f3f5f4" data-road-paper-svg/>
        <defs>
          <pattern id="asph" patternUnits="userSpaceOnUse" width="256" height="256"><image href="/img/tex-asphalt-512.webp" width="256" height="256"/></pattern>
          <linearGradient id="shoulder" x1="0" x2="1"><stop offset="0" stop-color="#1a1e1c"/><stop offset="1" stop-color="#151816"/></linearGradient>
        </defs>
        <path d="${d}" fill="none" stroke="rgba(0,0,0,.55)" stroke-width="${R + 46}" stroke-linejoin="round" transform="translate(0 14)" data-road-shadow/>
        <path d="${d}" fill="none" stroke="#1d2220" stroke-width="${R + 22}" stroke-linejoin="round"/>
        <path d="${d}" fill="none" stroke="rgba(236,240,238,.55)" stroke-width="${R}" stroke-linejoin="round"/>
        <path d="${d}" fill="none" stroke="url(#asph)" stroke-width="${R - 8}" stroke-linejoin="round"/>
        <path d="${d}" fill="none" stroke="rgba(236,240,238,.75)" stroke-width="3" stroke-dasharray="30 26" stroke-linejoin="round"/>`;
      world.style.height = `${worldH}px`;

      // paradas: fotos alternando lados (desktop) ou à direita da pista (mobile)
      stationEls.forEach((el, i) => {
        const side = mobile ? 'r' : i % 2 ? 'r' : 'l';
        el.classList.toggle('station--r', side === 'r');
        el.classList.toggle('station--l', side === 'l');
        el.style.top = `${stopY[i]}px`;
      });

      const carW = R * 0.52;
      carEl.style.width = `${carW}px`;
      band.style.setProperty('--road-w', `${R}px`);
      geo = { vw, vh, R, worldH, carW, y0 };
    };

    /** abertura: branco/preto, carro lateral → 3/4 → superior, textos na faixa preta */
    const drawIntro = () => {
      const { vw, vh, R, carW, y0 } = geo;
      const u = st.u;
      const hp = handoffPose(vw, vh, mobile);
      const k = smooth(u / 0.3);
      const w = lerp(hp.w, intro.w2, k);
      const div = lerp(hp.div, intro.div2, k);
      const v = smooth((u - M0) / (M1 - M0)); // lateral → superior
      const cxA = hp.x + hp.w / 2;
      const cxB = intro.xEnd - vw * 0.05;
      // anda até o fim da abertura (sem parada na entrega para a pista)
      const cx = u < M0 ? lerp(cxA, cxB, smooth(u / M0) * 0.5 + (u / M0) * 0.5) : lerp(cxB, intro.xEnd, (u - M0) / (1 - M0));
      // marcações correm sob o carro a partir do estreitamento (sensação de velocidade contínua)
      // marcações correm com o chão e param exatamente na fase das marcações da pista desenhada (M1)
      const dashStart = intro.xEnd - vw * 1.6; // início do tracejado da pista desenhada, na tela
      const laneX = -(dashStart + (M1 - Math.min(u, M1)) * 10 * intro.w2);

      // faixa preta → pista horizontal (mesma largura e posição da pista desenhada)
      const half = (R + 22) / 2;
      const bTop = lerp(div, y0 - half, v);
      const bBot = lerp(vh + 2, y0 + half, v);
      band.style.setProperty('--band-top', `${bTop}px`);
      band.style.setProperty('--band-h', `${bBot - bTop}px`);
      band.style.setProperty('--road', String(v));
      band.style.setProperty('--lane-x', `${-laneX}px`);
      // a pista desenhada surge por baixo da faixa; à direita da curva a faixa recua (da borda até a curva)
      // troca instantânea em M1: na tela só há reta, e faixa e pista desenhada são idênticas
      // (largura, acostamento, fase do asfalto e do tracejado)
      band.style.setProperty('--tex-x', `${camX0}px`);
      band.style.setProperty('--tex-y', `${-bTop}px`);
      band.style.opacity = u < M1 ? '1' : '0';
      view.style.opacity = u < M1 ? '0' : '1';

      // carro: uma imagem por vez (lateral, 3/4, superior), mesma pegada no chão
      const Lf = lerp(w, carW * 2, v);
      const bump = 1 + 0.16 * Math.sin(Math.PI * v);
      const sideCy = bTop - (Lf / 3) * CONTACT + Lf / 6;
      const cy = lerp(sideCy, (bTop + bBot) / 2, v);
      const mode = v < 0.35 ? 0 : v < 0.65 ? 1 : 2;
      // a câmera acompanha o carro: o chão corre sob ele (rodas e velocímetro), ~10 comprimentos na abertura
      const travel = cx - cxA + u * 10 * intro.w2;
      if (mode === 0) {
        const sw = Lf * bump;
        sideEl.style.width = `${sw}px`;
        sideEl.style.setProperty('--wheel', `${((travel / (TIRE_R * w)) * 180) / Math.PI}deg`);
        gsap.set(sideEl, { x: cx - sw / 2, y: cy - sw / 6, visibility: 'visible' });
      } else gsap.set(sideEl, { visibility: 'hidden' });
      if (mode === 1) {
        const mw = Lf * 1.08 * bump;
        midEl.style.width = `${mw}px`;
        gsap.set(midEl, { x: cx - mw / 2, y: cy - mw / 4, visibility: 'visible' });
      } else gsap.set(midEl, { visibility: 'hidden' });
      gsap.set(carEl, { x: cx - carW / 2, y: cy - carW, rotation: 90, scale: (Lf * bump) / (carW * 2), opacity: mode === 2 ? 1 : 0 });
      reportTravel('road', (travel / vh) * 1.6);

      // "Nossos serviços": gelo suave na área branca, atrás do carro, correndo para a esquerda
      // ocupa toda a área branca: das letras maiúsculas logo abaixo do header até a divisão (base apoiada nela)
      const capTop = Math.max(76, vh * 0.1);
      const fs = Math.max(48, (div - capTop) / CAP);
      big.style.fontSize = `${fs}px`;
      gsap.set(big, { x: lerp(vw * 1.02, -big.offsetWidth - vw * 0.05, u / M0), y: div - fs * (1 + CAP) / 2 + fs * 0.035, opacity: 1 - v });

      // textos atravessam a área preta (direita → esquerda)
      blocks.forEach((el, i) => {
        const [a, b, c, d] = WIN[i];
        const kin = easeOut((u - a) / (b - a));
        const kout = easeIn((u - c) / (d - c));
        // entra pela direita, deriva devagar durante a leitura e sai pela esquerda
        const drift = -vw * 0.035 * clamp01((u - b) / (c - b));
        const hold = vw * 0.035 * -1;
        const x = u < b ? lerp(vw, 0, kin) : u < c ? drift : lerp(hold, -(el.offsetWidth + vw * 0.12), kout);
        // centrado na área preta abaixo do carro
        const y = bTop + Math.max(24, (vh - bTop - el.offsetHeight) * 0.45);
        gsap.set(el, { x, y, autoAlpha: u <= a || u >= d ? 0 : Math.min(kin * 1.4, 1 - kout) });
      });
      // contagem de 0 ao valor final acompanha a rolagem; o valor final fica visível antes da saída
      blocks.forEach((el, i) => {
        const c = el.querySelector<HTMLElement>('[data-count]');
        if (!c) return;
        const [, b, cOut] = WIN[i];
        const kc = easeOut((u - (b - 0.01)) / ((cOut - b) * 0.75));
        c.textContent = fmt.format(Math.round(Number(c.dataset.count) * kc));
      });

      gsap.set(world, { x: camX0, y: 0 });
      // branco só acima da faixa/pista; abaixo dela o fundo é sempre preto
      paper.style.height = `${Math.max(0, bTop)}px`;
      paper.style.opacity = '1';
      paperSvg?.setAttribute('fill-opacity', '1');
      stage.style.setProperty('--shade', '0');
      stage.style.setProperty('--tex', '0');
      gsap.set(glow, { opacity: 0 });
      stationsEl.style.opacity = '0';
      return travel;
    };

    let introTravel = 0;
    let paperSvg: SVGPathElement | null = null;
    const draw = () => {
      paperSvg = svg.querySelector('[data-road-paper-svg]');
      const { vw, vh, worldH } = geo;
      if (st.u < 1) {
        introTravel = drawIntro();
        index.style.setProperty('--prog', '0');
        drawRoll();
        return;
      }
      gsap.set([sideEl, midEl], { visibility: 'hidden' });
      gsap.set(blocks, { autoAlpha: 0 });
      gsap.set(big, { opacity: 0 });
      band.style.opacity = '0';
      view.style.opacity = '1';

      const dist = d0 + st.t * (dArr - d0) + st.t2 * (1 - dArr);
      const dpx = dist * total;
      const car = pointAt(pts, dpx);
      reportTravel('road', ((introTravel + dpx - d0 * total) / (vh || 1)) * 1.6);
      // câmera: horizontal só até o fim da curva (celular); vertical acompanha o carro, sem passar dos limites do mundo
      // na reta a câmera segue o carro (ele fica onde a abertura o entregou e a pista corre);
      // na curva volta ao enquadramento da pista vertical
      const camX = (intro.xEnd - car.x) * (1 - smooth((dpx - dCs) / Math.max(1, dCe + vh * 0.5 - dCs)));
      const camY = Math.max(0, Math.min(worldH - vh, car.y - vh * 0.46));
      gsap.set(world, { x: camX, y: -camY });
      gsap.set(carEl, {
        x: car.x + camX - geo.carW / 2,
        y: car.y - camY - geo.carW,
        rotation: (car.ang * 180) / Math.PI + 90,
        scale: 1,
        opacity: 1,
      });
      // branco acima da pista escurece durante a curva: escuro por completo antes das fotos dos serviços
      const dark = smooth((dpx - dCs) / Math.max(1, dCe - dCs));
      paper.style.height = '0px';
      paperSvg?.setAttribute('fill-opacity', String(1 - dark));
      stage.style.setProperty('--shade', String(dark));
      stage.style.setProperty('--tex', String(dark));
      stationsEl.style.opacity = String(smooth((dpx - dCe) / (vh * 0.12)));
      gsap.set(glow, { x: car.x + camX, y: car.y - camY, opacity: dark }); // luz suave acompanha o carro

      // paradas: aproximação revela, foto com parallax interno
      let active = -1;
      stationEls.forEach((el, i) => {
        const dy = (stopY[i] - car.y) / vh; // >0: ainda à frente
        const k = Math.max(0, Math.min(1, 1 - (dy - 0.15) / 0.55));
        el.style.setProperty('--k', k.toFixed(3));
        el.style.setProperty('--py', `${(dy * 40).toFixed(1)}px`);
        if (dy < 0.35 && dy > -0.65) active = i;
      });
      indexEls.forEach((li, i) => li.classList.toggle('is-on', i === active));
      index.style.setProperty('--prog', String(st.t));
      drawRoll();
      void vw;
    };

    const drawRoll = () => {
      const { vw, vh } = geo;
      // rolo: sobe pela esquerda e corre para a direita. Mão/braço em escala menor; largura da foto ≥ 1,5× a tela
      // para a ponta cortada do antebraço (borda direita da foto) ficar sempre fora do quadro.
      const H = Math.max(Math.max((vw * 2.05) / ROLL_AR, vh * 1.3) * HAND_SCALE, (vw * 1.5) / ROLL_AR);
      const W = H * ROLL_AR;
      const edge = st.roll * (vw * 1.2); // costas do rolo = borda do material na tela
      const left = edge - ROLL_BACK * W;
      const topFinal = (vh - H) / 2;
      const lift = (1 - st.rise) * (vh * 1.2 + 40); // subida: tudo junto
      const top = topFinal + lift;
      const vis = st.rise > 0 && st.roll < 1 ? 'visible' : 'hidden';
      roll.style.width = `${W}px`;
      gsap.set(roll, { x: left, y: top, visibility: vis });
      // cilindro alongado: mesma largura e posição do rolo da foto, de acima a abaixo da tela (pontas fora do quadro)
      const ch = Math.max(H, vh * 1.16);
      core.style.width = `${(CORE_X1 - CORE_X0) * W}px`;
      core.style.height = `${ch}px`;
      core.style.backgroundSize = `${W}px ${ch}px`;
      core.style.backgroundPosition = `${-CORE_X0 * W}px 0`;
      gsap.set(core, { x: left + CORE_X0 * W, y: (vh - ch) / 2 + lift, visibility: vis });
      const shown = Math.max(0, Math.min(vw, edge));
      reveal.style.clipPath = `inset(0 ${vw - shown}px 0 0)`;
      gsap.set(shade, { x: shown - 90, opacity: st.roll > 0 && st.roll < 1 ? 1 : 0 });
    };

    build();
    draw();
    live();

    const I = U.intro;
    const M = U.main;
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 0.7, invalidateOnRefresh: true,
        onRefresh: () => { build(); draw(); live(); },
        onToggle: live,
        // a abertura segue a rolagem sem atraso (começa exatamente na pose em que o veículo termina)
        onUpdate: (self) => {
          live();
          st.u = clamp01((self.progress * (I + M)) / I);
          draw();
        },
      },
    });

    // abertura (protótipo original)
    tl.to({}, { duration: I }, 0)
      // pista aprovada (posições originais deslocadas pela abertura)
      .fromTo(index, { opacity: 0 }, { opacity: 1, duration: 0.03 * M }, I + 0.14 * M)
      // começa já em movimento (o carro vem andando da abertura) e desacelera na chegada como antes
      .to(st, { t: 1, duration: 0.8 * M, ease: (x: number) => 0.5 * x + 0.5 * (x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) ** 2), onUpdate: draw }, I)
      .to(st, { t2: 1, duration: 0.2 * M, ease: 'power1.in', onUpdate: draw }, I + 0.8 * M)
      .to(index, { opacity: 0, duration: 0.02 * M }, I + 0.8 * M)
      // rolo
      .to(st, { rise: 1, duration: 0.04 * M, ease: 'power2.out', onUpdate: draw }, I + 0.84 * M)
      .to(st, { roll: 1, duration: 0.12 * M, ease: 'power1.inOut', onUpdate: draw }, I + 0.88 * M);

    const onResize = () => { build(); draw(); };
    addEventListener('resize', onResize);
    addEventListener('scroll', live, { passive: true });
    return () => {
      removeEventListener('resize', onResize);
      removeEventListener('scroll', live);
      stage.insertBefore(stationsEl, sideEl);
    };
  });
}
