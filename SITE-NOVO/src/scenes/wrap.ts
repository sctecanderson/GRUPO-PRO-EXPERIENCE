import { gsap, reducedMotion } from '../lib/motion';
import { prepareRegistro } from '../lib/registro';

/*
 * Cena do veículo — etapas em uma timeline (progresso 0→1 do scroll):
 *  A 0.00–0.12  apresentação: luz acende, título entra, carro grande
 *  B 0.14–0.24  saída do texto: título sai, carro vai ao centro
 *  C 0.24–0.34  close: câmera aproxima; mão entra pela esquerda
 *    0.34–0.70  aplicação: câmera acompanha a mão, máscara segue a lâmina
 *  D 0.70–0.80  mão desliza para baixo e sai; câmera recua
 *  E 0.84–1.00  partida: carro (voltado para a direita) acelera e sai pela direita
 *
 * Câmera: o carro (inner) recebe translate(L, T) scale(s) com origem 0 0.
 * A lâmina fica num X de tela quase fixo; o carro desliza por baixo dela,
 * então o recorte do braço (borda esquerda da foto) nunca entra na tela.
 */

/** Medidas da foto da mão (assets/src/proto/b64-05): lâmina em ~95,5% da largura, centro vertical em ~50% */
const BLADE_X = 0.955;
const BLADE_Y = 0.5;
/** Centro vertical da lateral (portas) dentro da foto do carro */
const BODY_Y = 0.6;

interface Rig {
  cw: number; // largura do carro sem zoom (px)
  zoom: number; // escala do close
  x0: number; // X da lâmina no início da passada (fração da largura da tela)
  x1: number; // X da lâmina no fim da passada
  sw: number; // largura da foto da mão (fração da tela) — garante recorte fora do quadro
  presY: number; // base do carro na apresentação (fração da altura)
  centerY: number; // base do carro centralizado
}

const RIGS: Record<'desktop' | 'mobile', Rig> = {
  desktop: { cw: 0.84, zoom: 1.45, x0: 0.2, x1: 0.42, sw: 0.46, presY: 0.9, centerY: 0.76 },
  mobile: { cw: 0.96, zoom: 2.0, x0: 0.24, x1: 0.46, sw: 0.5, presY: 0.84, centerY: 0.68 },
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function initWrap() {
  const sec = document.querySelector<HTMLElement>('[data-wrap]')!;
  const stage = sec.querySelector<HTMLElement>('.wrap__stage')!;
  const light = sec.querySelector<HTMLElement>('[data-light]')!;
  const floor = sec.querySelector<HTMLElement>('[data-floor]')!;
  const copy = sec.querySelector<HTMLElement>('[data-wrap-copy]')!;
  const title = sec.querySelector<HTMLElement>('[data-reg]')!;
  const car = sec.querySelector<HTMLElement>('[data-car]')!;
  const inner = sec.querySelector<HTMLElement>('[data-car-inner]')!;
  const wrapped = sec.querySelector<HTMLElement>('[data-car-wrapped]')!;
  const reflect = sec.querySelector<HTMLElement>('[data-reflect]')!;
  const trails = Array.from(sec.querySelectorAll<HTMLElement>('[data-trail]'));
  const sq = sec.querySelector<HTMLElement>('[data-squeegee]')!;
  const caption = sec.querySelector<HTMLElement>('[data-wrap-caption]')!;

  if (reducedMotion()) return;

  const { lines, ghosts } = prepareRegistro(title);

  const mm = gsap.matchMedia();
  mm.add({ desktop: '(min-width: 768px)', mobile: '(max-width: 767px)' }, (ctx) => {
    const rig = RIGS[ctx.conditions?.mobile ? 'mobile' : 'desktop'];
    // estados das etapas (cada um 0→1, tweenados pela timeline)
    const st = { center: 0, zin: 0, p: 0, zout: 0, hand: 0, drive: 0 };

    const draw = () => {
      const vw = stage.clientWidth;
      const vh = stage.clientHeight;
      const cw = Math.min(rig.cw * vw, 1500);
      car.style.setProperty('--cw', `${cw}px`);
      const ch = cw / 3;

      // enquadramentos (L = x do carro, T = y do topo do carro, s = escala)
      const L1 = (vw - cw) / 2;
      const Tpres = rig.presY * vh - ch;
      const Tcen = rig.centerY * vh - ch;
      const appX = (p: number) => lerp(rig.x0, rig.x1, p) * vw; // X da lâmina na tela
      const appL = (p: number) => appX(p) - p * cw * rig.zoom;
      const appT = vh * 0.58 - BODY_Y * ch * rig.zoom;

      let L = L1;
      let T = lerp(Tpres, Tcen, st.center);
      let s = 1;
      // entra no close (p = 0)
      L = lerp(L, appL(0), st.zin);
      T = lerp(T, appT, st.zin);
      s = lerp(s, rig.zoom, st.zin);
      // durante a aplicação a câmera segue a mão
      if (st.zin >= 1) L = appL(st.p);
      // recua para o enquadramento central
      if (st.zout > 0) {
        L = lerp(appL(1), L1, st.zout);
        T = lerp(appT, Tcen, st.zout);
        s = lerp(rig.zoom, 1, st.zout);
      }
      // partida: acelera para a direita até sair do quadro
      const d = st.drive * st.drive;
      L += d * (vw - L1 + cw * 0.1);

      gsap.set(inner, { x: L, y: T, scale: s });
      floor.style.setProperty('--floor-y', `${T + ch * s * 0.965}px`);

      // máscara da arte acompanha a lâmina
      const clip = `inset(0 ${(1 - st.p) * 100}% 0 0)`;
      wrapped.style.clipPath = clip;
      reflect.style.clipPath = clip;

      // rastros de velocidade (só na partida)
      trails.forEach((t, i) => {
        const k = (i + 1) * 0.06 * cw;
        gsap.set(t, { x: -d * k, opacity: st.drive > 0.02 ? (0.32 - i * 0.12) * Math.min(1, st.drive * 3) : 0 });
      });

      // mão: lâmina em appX; entra pela esquerda; ao terminar desliza para baixo
      const sw = rig.sw * vw;
      const sh = sw / 3;
      const enter = 1 - st.zin; // 1 = fora (à esquerda)
      const bladeX = appX(st.p) - enter * vw * 0.5;
      const stroke = Math.sin(st.p * Math.PI * 6) * (1 - st.hand);
      const bladeY = T + BODY_Y * ch * s + stroke * sh * 0.06;
      gsap.set(sq, {
        x: bladeX - BLADE_X * sw,
        y: bladeY - BLADE_Y * sh + st.hand * vh * 0.75,
        rotation: stroke * -2 + st.hand * 9,
        visibility: st.zin > 0.01 && st.hand < 1 ? 'visible' : 'hidden',
      });
      sq.style.setProperty('--sw', `${sw}px`);
    };

    gsap.set(copy.querySelectorAll('.eyebrow, .wrap__lede'), { opacity: 0, y: 16 });
    gsap.set(lines, { opacity: 0, yPercent: 30 });
    draw();

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 0.7, invalidateOnRefresh: true, onRefresh: draw },
    });

    // A — apresentação
    tl.fromTo(light, { opacity: 0 }, { opacity: 1, duration: 0.1 }, 0)
      .fromTo(floor, { opacity: 0 }, { opacity: 1, duration: 0.1 }, 0)
      .fromTo(car, { filter: 'brightness(0.3)' }, { filter: 'brightness(1)', duration: 0.1, ease: 'power1.out' }, 0)
      .to(copy.querySelector('.eyebrow'), { opacity: 1, y: 0, duration: 0.04 }, 0.02);
    lines.forEach((line, i) => {
      const [c, m] = ghosts[i];
      const at = 0.03 + i * 0.025;
      tl.to(line, { opacity: 1, yPercent: 0, duration: 0.06, ease: 'power2.out' }, at)
        .fromTo(c, { x: '-0.045em', opacity: 0.5 }, { x: 0, opacity: 0, duration: 0.08 }, at)
        .fromTo(m, { x: '0.045em', opacity: 0.5 }, { x: 0, opacity: 0, duration: 0.08 }, at);
    });
    tl.to(copy.querySelector('.wrap__lede'), { opacity: 1, y: 0, duration: 0.05 }, 0.08)
      // B — texto sai antes de qualquer ferramenta
      .to(copy, { y: () => -innerHeight * 0.12, opacity: 0, duration: 0.08, ease: 'power2.in' }, 0.14)
      .to(st, { center: 1, duration: 0.1, ease: 'power2.inOut', onUpdate: draw }, 0.16)
      // C — close e entrada da mão
      .to(st, { zin: 1, duration: 0.1, ease: 'power2.inOut', onUpdate: draw }, 0.25)
      .to(st, { p: 1, duration: 0.35, ease: 'none', onUpdate: draw }, 0.35)
      // D — mão desce e sai; câmera recua
      .to(st, { hand: 1, duration: 0.07, ease: 'power2.in', onUpdate: draw }, 0.71)
      .to(st, { zout: 1, duration: 0.1, ease: 'power2.inOut', onUpdate: draw }, 0.74)
      .fromTo(caption, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.05 }, 0.8)
      // E — partida
      .to(caption, { opacity: 0, duration: 0.04 }, 0.88)
      .to(st, { drive: 1, duration: 0.12, ease: 'none', onUpdate: draw }, 0.88)
      .to(light, { opacity: 0.35, duration: 0.1 }, 0.9);

    const onResize = () => draw();
    addEventListener('resize', onResize);
    return () => removeEventListener('resize', onResize);
  });
}
