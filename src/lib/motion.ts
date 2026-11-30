import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

/** Movimento reduzido: classe `.rm` definida antes da pintura pelas preferências (lib/prefs.ts):
 *  escolha explícita do visitante no painel de acessibilidade ou, por padrão, prefers-reduced-motion. */
export const reducedMotion = () => document.documentElement.classList.contains('rm');
export const isMobile = () => matchMedia('(max-width: 767px)').matches;

let lenis: Lenis | null = null;

/** Lenis só em desktop com mouse e sem preferência por movimento reduzido. */
export function initSmoothScroll(): Lenis | null {
  if (reducedMotion() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return null;
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis?.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  return lenis;
}

export const getLenis = () => lenis;

export function scrollToTarget(target: string | HTMLElement) {
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { duration: 1.4 });
  else el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
}

export { gsap, ScrollTrigger };
