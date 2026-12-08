import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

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

let activeScrollRaf = 0;

function cancelSmoothScroll() {
  if (activeScrollRaf) {
    cancelAnimationFrame(activeScrollRaf);
    activeScrollRaf = 0;
  }
}

/** Rolagem suave controlada por rAF para mobile: acompanha o destino real mesmo em páginas longas com lazy-load/ScrollTrigger, cedendo ao toque do visitante. */
function smoothScrollToElement(el: HTMLElement) {
  cancelSmoothScroll();
  const startY = window.scrollY;
  const initialTargetY = Math.max(0, el.getBoundingClientRect().top + startY);
  const dist = Math.abs(initialTargetY - startY);
  if (dist < 2) return;

  const duration = Math.min(900, Math.max(480, 420 + dist * 0.025));
  const t0 = performance.now();
  const stopOnUserInput = () => {
    cancelSmoothScroll();
    window.removeEventListener('touchstart', stopOnUserInput);
    window.removeEventListener('wheel', stopOnUserInput);
  };
  window.addEventListener('touchstart', stopOnUserInput, { passive: true, once: true });
  window.addEventListener('wheel', stopOnUserInput, { passive: true, once: true });

  const step = (now: number) => {
    const p = Math.min(1, (now - t0) / duration);
    const eased = 1 - Math.pow(1 - p, 3); // easeOutCubic
    const currentTargetY = Math.max(0, el.getBoundingClientRect().top + window.scrollY);
    const y = startY + (currentTargetY - startY) * eased;
    window.scrollTo({ top: Math.round(y), behavior: 'auto' });
    if (p < 1) {
      activeScrollRaf = requestAnimationFrame(step);
    } else {
      activeScrollRaf = 0;
      window.removeEventListener('touchstart', stopOnUserInput);
      window.removeEventListener('wheel', stopOnUserInput);
      // ajuste final caso lazy-load tenha deslocado o alvo no último frame
      const finalY = Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY));
      if (Math.abs(finalY - window.scrollY) > 2) {
        window.scrollTo({ top: finalY, behavior: 'auto' });
      }
    }
  };
  activeScrollRaf = requestAnimationFrame(step);
}

export function scrollToTarget(target: string | HTMLElement) {
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
  if (!el) return;
  if (lenis) {
    lenis.scrollTo(el, { duration: 1.4 });
    return;
  }
  if (reducedMotion()) {
    window.scrollTo({ top: Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY)), behavior: 'auto' });
    return;
  }
  smoothScrollToElement(el);
}

export { gsap, ScrollTrigger };
