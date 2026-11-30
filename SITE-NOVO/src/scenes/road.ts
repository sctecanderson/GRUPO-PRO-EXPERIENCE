import { services, arrival } from '../content/services';
import { works } from '../content/portfolio';
import { picture } from '../lib/media';
import { gsap, reducedMotion } from '../lib/motion';
import { prepareRegistro } from '../lib/registro';

/*
 * Jornada pelos serviços — continuação direta da cena do veículo.
 *  0.00–0.08  câmera sobe: o piso do estúdio gira até virar a vista aérea da pista
 *  0.06–0.80  o mesmo carro (vista superior real) entra pela direita, faz a curva e desce a pista;
 *             cada serviço é uma parada com foto real à beira da estrada
 *  0.80–1.00  passa pela sede e segue: a pista continua viva sob o rolo
 *  0.84–1.00  rolo grande sobe pela esquerda e corre para a direita, cobrindo a pista e revelando a galeria
 */

/** Rolo na foto (assets/src/proto/b64-06): cilindro em ~0,325–0,42 da largura; antebraço à direita até a borda.
 *  O material sai pelas costas do rolo (lado esquerdo) quando ele corre para a direita. */
const ROLL_BACK = 0.325;
const ROLL_AR = 1671 / 941;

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
  const stage = sec.querySelector<HTMLElement>('.road__stage')!;
  const view = sec.querySelector<HTMLElement>('[data-road-view]')!;
  const world = sec.querySelector<HTMLElement>('[data-world]')!;
  const svg = sec.querySelector<SVGSVGElement>('[data-road-svg]')!;
  const stationsEl = sec.querySelector<HTMLElement>('[data-stations]')!;
  const carEl = sec.querySelector<HTMLElement>('[data-road-car]')!;
  const glow = sec.querySelector<HTMLElement>('[data-road-glow]')!;
  const head = sec.querySelector<HTMLElement>('[data-road-head]')!;
  const title = head.querySelector<HTMLElement>('[data-reg]')!;
  const index = sec.querySelector<HTMLElement>('[data-road-index]')!;
  const reveal = sec.querySelector<HTMLElement>('[data-reveal]')!;
  const shade = sec.querySelector<HTMLElement>('[data-reveal-shade]')!;
  const roll = sec.querySelector<HTMLElement>('[data-roll]')!;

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

  if (reducedMotion()) return;

  const stationEls = Array.from(stationsEl.querySelectorAll<HTMLElement>('[data-station]'));
  const indexEls = Array.from(index.querySelectorAll<HTMLElement>('li'));
  const { lines, ghosts } = prepareRegistro(title);

  const mm = gsap.matchMedia();
  mm.add({ desktop: '(min-width: 768px)', mobile: '(max-width: 767px)' }, (ctx) => {
    const mobile = !!ctx.conditions?.mobile;
    // paradas andam junto com o mundo; recolocadas a cada troca de breakpoint (a limpeza do contexto anterior as devolve ao palco)
    world.appendChild(stationsEl);
    let pts: Pt[] = [];
    let total = 1;
    let stopY: number[] = [];
    let geo = { vw: 0, vh: 0, R: 0, worldH: 0, carW: 0 };
    let dArr = 0.9; // fração do percurso até a sede
    const st = { t: 0, t2: 0, roll: 0, rise: 0 };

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

      pts = [];
      // reta de entrada (da direita para a esquerda), com a curva do lado direito, longe do título
      samplePath((t) => ({ x: vw * 1.1 + (cx + vw * 0.16 - vw * 1.1) * t, y: y0 }), 40, pts);
      // curva para baixo
      samplePath((t) => ({
        x: bez(cx + vw * 0.16, cx, cx, cx, t),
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

      // desenho da pista
      const d = 'M' + pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L');
      svg.setAttribute('viewBox', `0 0 ${vw} ${worldH}`);
      svg.setAttribute('width', String(vw));
      svg.setAttribute('height', String(worldH));
      svg.innerHTML = `
        <defs>
          <pattern id="asph" patternUnits="userSpaceOnUse" width="256" height="256"><image href="/img/tex-asphalt-512.webp" width="256" height="256"/></pattern>
          <linearGradient id="shoulder" x1="0" x2="1"><stop offset="0" stop-color="#1a1e1c"/><stop offset="1" stop-color="#151816"/></linearGradient>
        </defs>
        <path d="${d}" fill="none" stroke="rgba(0,0,0,.55)" stroke-width="${R + 46}" stroke-linejoin="round" transform="translate(0 14)"/>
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
      geo = { vw, vh, R, worldH, carW };
    };

    const draw = () => {
      const { vw, vh, worldH } = geo;
      const dist = st.t * dArr + st.t2 * (1 - dArr);
      const car = pointAt(pts, dist * total);
      // câmera acompanha o carro (vertical), sem passar dos limites do mundo
      const camY = Math.max(0, Math.min(worldH - vh, car.y - vh * 0.46));
      gsap.set(world, { y: -camY });
      gsap.set(carEl, {
        x: car.x - geo.carW / 2,
        y: car.y - camY - geo.carW,
        rotation: (car.ang * 180) / Math.PI + 90,
        opacity: dist > 0 ? 1 : 0,
      });

      gsap.set(glow, { x: car.x, y: car.y - camY, opacity: dist > 0 ? 1 : 0 }); // luz suave acompanha o carro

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

      // rolo: sobe pela esquerda (o topo da foto é a ponta natural do rolo; a base cortada fica sempre abaixo da tela)
      // e corre para a direita. Largura ≥ 2× a tela: o antebraço sempre ultrapassa a borda direita.
      const H = Math.max((vw * 2.05) / ROLL_AR, vh * 1.3);
      const W = H * ROLL_AR;
      const edge = st.roll * (vw * 1.2); // costas do rolo = borda do material na tela
      const left = edge - ROLL_BACK * W;
      const topFinal = (vh - H) / 2;
      const top = topFinal + (1 - st.rise) * (vh - topFinal + 40);
      roll.style.width = `${W}px`;
      gsap.set(roll, { x: left, y: top, visibility: st.rise > 0 && st.roll < 1 ? 'visible' : 'hidden' });
      const shown = Math.max(0, Math.min(vw, edge));
      reveal.style.clipPath = `inset(0 ${vw - shown}px 0 0)`;
      gsap.set(shade, { x: shown - 90, opacity: st.roll > 0 && st.roll < 1 ? 1 : 0 });
    };

    build();
    draw();

    gsap.set(lines, { opacity: 0, yPercent: 30 });
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 0.7, invalidateOnRefresh: true,
        onRefresh: () => { build(); draw(); },
      },
    });

    // câmera sobe: piso gira até a vista aérea
    tl.fromTo(view, { rotateX: 64, scale: 1.5, opacity: 0, yPercent: 18 }, { rotateX: 0, scale: 1, opacity: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, 0)
      .fromTo(head, { opacity: 0 }, { opacity: 1, duration: 0.02 }, 0.02);
    lines.forEach((line, i) => {
      const [c, m] = ghosts[i];
      const at = 0.03 + i * 0.015;
      tl.to(line, { opacity: 1, yPercent: 0, duration: 0.04, ease: 'power2.out' }, at)
        .fromTo(c, { x: '-0.045em', opacity: 0.5 }, { x: 0, opacity: 0, duration: 0.05 }, at)
        .fromTo(m, { x: '0.045em', opacity: 0.5 }, { x: 0, opacity: 0, duration: 0.05 }, at);
    });
    tl.to(head, { opacity: 0, y: () => -innerHeight * 0.08, duration: 0.04, ease: 'power1.in' }, 0.13)
      .fromTo(index, { opacity: 0 }, { opacity: 1, duration: 0.03 }, 0.14)
      // percurso
      .to(st, { t: 1, duration: 0.74, ease: 'power1.inOut', onUpdate: draw }, 0.06)
      .to(st, { t2: 1, duration: 0.2, ease: 'power1.in', onUpdate: draw }, 0.8)
      .to(index, { opacity: 0, duration: 0.02 }, 0.8)
      // rolo
      .to(st, { rise: 1, duration: 0.04, ease: 'power2.out', onUpdate: draw }, 0.84)
      .to(st, { roll: 1, duration: 0.12, ease: 'power1.inOut', onUpdate: draw }, 0.88);

    const onResize = () => { build(); draw(); };
    addEventListener('resize', onResize);
    return () => {
      removeEventListener('resize', onResize);
      stage.insertBefore(stationsEl, carEl);
    };
  });
}
