import { works, type Work } from '../content/portfolio';
import { picture } from '../lib/media';
import { gsap, ScrollTrigger, reducedMotion } from '../lib/motion';
import { registroTimeline } from '../lib/registro';

const COLS = 3;
/** duração (s) de um ciclo completo e direção de cada coluna */
const SPEED = [74, 92, 64];
const DIR = [1, -1, 1];

function tile(w: Work, eager: boolean) {
  const cap = w.client ? `<b>${w.client}</b><span>${w.kind}</span>` : `<b>${w.kind}</b>`;
  return `<figure class="tile" style="aspect-ratio:${w.ratio}">
    ${picture({ name: w.img, widths: w.widths, sizes: '(max-width: 767px) 45vw, 20vw', alt: w.client ? `${w.kind} para ${w.client}` : w.kind, eager })}
    <figcaption>${cap}</figcaption>
  </figure>`;
}

function buildWall(wall: HTMLElement) {
  const cols: Work[][] = Array.from({ length: COLS }, () => []);
  works.forEach((w, i) => cols[i % COLS].push(w));
  wall.innerHTML = cols
    .map((list, c) => {
      const html = list.map((w, i) => tile(w, c !== 2 && i < 2)).join('');
      // conteúdo duplicado para o loop contínuo; a cópia fica fora da árvore de acessibilidade
      return `<div class="col" data-col="${c}"><div class="col__track">${html}<div class="col__dup" aria-hidden="true" style="display:contents">${html}</div></div></div>`;
    })
    .join('');
}

export function initHero() {
  const hero = document.querySelector<HTMLElement>('[data-hero]')!;
  const wallWrap = hero.querySelector<HTMLElement>('.hero__wall-wrap')!;
  const wall = hero.querySelector<HTMLElement>('[data-wall]')!;
  const copy = hero.querySelector<HTMLElement>('[data-hero-copy]')!;
  const title = hero.querySelector<HTMLElement>('[data-reg]')!;
  const shade = hero.querySelector<HTMLElement>('.hero__shade')!;
  const foot = hero.querySelector<HTMLElement>('.hero__foot')!;
  const stage = hero.querySelector<HTMLElement>('.hero__stage')!;
  const fade = hero.querySelector<HTMLElement>('.hero__fade')!;

  buildWall(wall);

  if (reducedMotion()) {
    document.documentElement.classList.add('rm');
    gsap.set(wall, { rotateX: 12, rotateY: -18, rotateZ: 8 });
    return;
  }

  // ---- Loop contínuo das colunas
  const tracks = Array.from(wall.querySelectorAll<HTMLElement>('.col__track'));
  const loops = tracks.map((t, i) =>
    gsap.fromTo(t, { yPercent: DIR[i] > 0 ? 0 : -50 }, { yPercent: DIR[i] > 0 ? -50 : 0, duration: SPEED[i], ease: 'none', repeat: -1 }),
  );

  // Velocidade: base × (hover desacelera) × (scroll acelera)
  const hover = tracks.map(() => ({ v: 1 }));
  let boost = 0;
  wall.querySelectorAll<HTMLElement>('.col').forEach((col, i) => {
    col.addEventListener('pointerenter', () => gsap.to(hover[i], { v: 0.12, duration: 0.8, ease: 'power2.out' }));
    col.addEventListener('pointerleave', () => gsap.to(hover[i], { v: 1, duration: 1.2, ease: 'power2.inOut' }));
  });
  const speedTick = () => {
    boost *= 0.92;
    loops.forEach((l, i) => l.timeScale(hover[i].v * (1 + boost)));
  };
  gsap.ticker.add(speedTick);

  // ---- Entrada (≤ 1,2 s): parede sobe, título entra em registro
  const introItems = copy.querySelectorAll('.eyebrow, .hero__lede, .hero__ctas');
  gsap.set(introItems, { y: 20, opacity: 0 }); // estado inicial explícito (evita piscar com stagger)
  const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
  intro
    .fromTo(wall, { opacity: 0, yPercent: 6 }, { opacity: 1, yPercent: 0, duration: 1.6, ease: 'power2.out' }, 0)
    .add(registroTimeline(title, { stagger: 0.1 }), 0.15)
    .to(introItems, { y: 0, opacity: 1, duration: 0.8, stagger: 0.08 }, 0.45)
    .from(foot, { opacity: 0, duration: 0.8 }, 0.9);

  // ---- Parallax sutil pelo ponteiro (desktop)
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const qx = gsap.quickTo(wallWrap, 'x', { duration: 1.2, ease: 'power3.out' });
    const qy = gsap.quickTo(wallWrap, 'y', { duration: 1.2, ease: 'power3.out' });
    hero.addEventListener('pointermove', (e) => {
      const nx = e.clientX / innerWidth - 0.5;
      const ny = e.clientY / innerHeight - 0.5;
      qx(nx * -18);
      qy(ny * -12);
    });
  }

  // ---- Cena controlada pelo scroll (ida e volta)
  // 1) parede perde a inclinação e centraliza  2) câmera atravessa a parede e escurece até o preto
  // 3) só então o hero sai: a cena do veículo já está fixa por baixo (wrap.css: margin-top -120vh = 100vh do
  //    palco + 20vh), começando escura (respiro com glow) antes de o carro entrar. Nunca um sobre o outro.
  const mm = gsap.matchMedia();
  mm.add({ desktop: '(min-width: 768px)', mobile: '(max-width: 767px)' }, (ctx) => {
    const mobile = !!ctx.conditions?.mobile;
    gsap.set(wall, mobile ? { rotateX: 8, rotateY: -10, rotateZ: 12 } : { rotateX: 14, rotateY: -22, rotateZ: 9 });

    // alturas em vh (hero.css / wrap.css): a fração é a mesma em qualquer tela
    const overlap = 1 - (innerHeight * 0.2) / Math.max(1, hero.offsetHeight - innerHeight);
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.6,
        invalidateOnRefresh: true,
        onUpdate: (self) => { boost = Math.min(4, boost + Math.abs(self.getVelocity()) / 2600); },
      },
    });

    tl.to(copy, { yPercent: -18, opacity: 0, duration: 0.2 }, 0)
      .to(foot, { opacity: 0, duration: 0.12 }, 0)
      .to(wall, {
        rotateX: 0, rotateY: 0, rotateZ: 0,
        xPercent: mobile ? -8 : -38, scale: mobile ? 1.05 : 1.1,
        duration: 0.45, ease: 'power1.inOut',
      }, 0)
      .to(shade, { opacity: 0.15, duration: 0.35 }, 0.05)
      .to(wall, { scale: mobile ? 2.6 : 2.9, duration: 0.5, ease: 'power2.in' }, 0.45)
      // escurece por completo antes de a cena do veículo começar; aí o hero (já preto) sai
      .fromTo(fade, { opacity: 0 }, { opacity: 1, duration: overlap - 0.02 - 0.6, ease: 'power1.in' }, 0.6)
      .set(stage, { autoAlpha: 0 }, overlap)
      .set({}, {}, 1);
  });

  // Pausa o loop quando o hero sai da tela
  ScrollTrigger.create({
    trigger: hero, start: 'top bottom', end: 'bottom top',
    onToggle: (s) => loops.forEach((l) => (s.isActive ? l.resume() : l.pause())),
  });

}
