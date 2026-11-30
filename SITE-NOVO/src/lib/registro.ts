import { gsap } from './motion';

/**
 * "Em registro": cada linha ganha duas cópias (ciano e magenta) deslocadas,
 * que convergem para a linha e somem. Usado com moderação: só em títulos.
 */
export function prepareRegistro(root: HTMLElement) {
  const lines = Array.from(root.querySelectorAll<HTMLElement>('.line'));
  const ghosts: HTMLElement[][] = lines.map((line) => {
    const text = line.textContent ?? '';
    return (['c', 'm'] as const).map((k) => {
      const g = document.createElement('span');
      g.className = `reg-ghost reg-ghost--${k}`;
      g.setAttribute('aria-hidden', 'true');
      g.textContent = text;
      line.appendChild(g);
      return g;
    });
  });
  return { lines, ghosts };
}

/** Timeline de convergência (para usar em intro ou dentro de um scrub). */
export function registroTimeline(root: HTMLElement, opts: { stagger?: number; offset?: number } = {}) {
  const { lines, ghosts } = prepareRegistro(root);
  const off = opts.offset ?? 0.045; // em em
  const tl = gsap.timeline();
  lines.forEach((line, i) => {
    const [c, m] = ghosts[i];
    const at = i * (opts.stagger ?? 0.09);
    tl.fromTo(line, { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.9, ease: 'power3.out' }, at)
      .fromTo(c, { x: `-${off}em`, y: `${off * 0.5}em`, opacity: 0.55 }, { x: 0, y: 0, opacity: 0, duration: 1.1, ease: 'power3.inOut' }, at + 0.05)
      .fromTo(m, { x: `${off}em`, y: `-${off * 0.4}em`, opacity: 0.55 }, { x: 0, y: 0, opacity: 0, duration: 1.1, ease: 'power3.inOut' }, at + 0.05);
  });
  return tl;
}
