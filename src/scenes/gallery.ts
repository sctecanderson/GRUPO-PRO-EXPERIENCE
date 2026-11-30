import { works, categories, type Work, type Category } from '../content/portfolio';
import { picture, imgUrl } from '../lib/media';
import { gsap, ScrollTrigger, reducedMotion, scrollToTarget, getLenis } from '../lib/motion';

/*
 * Galeria editorial: trilha horizontal com alturas variadas.
 * Desktop: seção com pin (sticky) e o scroll vertical move a trilha; parallax interno e escala pela distância ao centro.
 * Mobile / movimento reduzido: rolagem horizontal nativa com snap (toque), sem pin.
 * Filtros por categoria, lightbox com teclado, botões e gesto de arrastar.
 */

const HEIGHTS = [0.6, 0.42, 0.52, 0.36, 0.56, 0.46]; // fração da altura útil
const ALIGN = ['start', 'end', 'center', 'start', 'end', 'center'];

/** Abre o lightbox da galeria com outra lista (ex.: miniaturas do Backdrop PRO). Preenchido em initGallery. */
export let openLightbox: (items: Work[], index: number, opener?: HTMLElement) => void = () => {};

export function initGallery() {
  const sec = document.querySelector<HTMLElement>('[data-gallery]')!;
  const viewport = sec.querySelector<HTMLElement>('[data-gallery-viewport]')!;
  const track = sec.querySelector<HTMLElement>('[data-gallery-track]')!;
  const chips = sec.querySelector<HTMLElement>('[data-chips]')!;
  const count = sec.querySelector<HTMLElement>('[data-gallery-count]')!;
  const prev = sec.querySelector<HTMLButtonElement>('[data-gal-prev]')!;
  const next = sec.querySelector<HTMLButtonElement>('[data-gal-next]')!;

  let filter: Category | 'Todos' = 'Todos';
  let list: Work[] = works;
  const pinned = () => !reducedMotion() && matchMedia('(min-width: 768px)').matches;

  chips.innerHTML = (['Todos', ...categories] as const)
    .map((c) => `<button type="button" class="chip" aria-pressed="${c === 'Todos'}" data-cat="${c}">${c}<span>${c === 'Todos' ? works.length : works.filter((w) => w.cat === c).length}</span></button>`)
    .join('');

  const render = () => {
    list = filter === 'Todos' ? works : works.filter((w) => w.cat === filter);
    track.innerHTML = list
      .map((w, i) => {
        const h = HEIGHTS[i % HEIGHTS.length];
        const label = w.client ? `${w.kind} · ${w.client}` : w.kind;
        return `<li class="g-item" style="--h:${h};--r:${w.ratio};align-self:${ALIGN[i % ALIGN.length]}">
          <button type="button" class="g-item__btn" data-i="${i}" aria-label="Ampliar: ${label}">
            <span class="g-item__media">${picture({ name: w.img, widths: w.widths, sizes: '(max-width: 767px) 78vw, 40vw', alt: label })}</span>
          </button>
          <p class="g-item__cap"><b>${w.client ?? w.kind}</b><span>${w.client ? w.kind : w.cat}</span></p>
        </li>`;
      })
      .join('');
    count.textContent = `${list.length} projetos${filter === 'Todos' ? '' : ` em ${filter}`}`;
    if (!reducedMotion()) gsap.from(track.children, { opacity: 0, x: 60, duration: 0.8, stagger: 0.04, ease: 'power3.out' });
  };

  chips.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-cat]');
    if (!b) return;
    filter = b.dataset.cat as Category | 'Todos';
    chips.querySelectorAll('[data-cat]').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
    render();
    layout();
    if (pinned()) scrollToTarget(sec);
    else viewport.scrollTo({ left: 0 });
  });

  // ---- pin + trilha horizontal (desktop)
  let st: ScrollTrigger | null = null;
  const maxX = () => Math.max(0, track.scrollWidth - viewport.clientWidth);
  const update = (p: number) => {
    const x = -p * maxX();
    gsap.set(track, { x });
    const vc = innerWidth / 2;
    track.querySelectorAll<HTMLElement>('.g-item').forEach((li) => {
      const r = li.getBoundingClientRect();
      const d = (r.left + r.width / 2 - vc) / innerWidth; // -1..1
      li.style.setProperty('--px', `${(-d * 7).toFixed(2)}%`);
      li.style.setProperty('--s', (1 - Math.min(0.06, Math.abs(d) * 0.06)).toFixed(3));
    });
  };
  const layout = () => {
    if (!pinned()) {
      sec.style.height = '';
      gsap.set(track, { x: 0 });
      st?.kill(); st = null;
      return;
    }
    sec.style.height = `${maxX() + innerHeight * 1.15}px`;
    if (!st) {
      st = ScrollTrigger.create({ trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 0.6, onUpdate: (s) => update(s.progress) });
    }
    ScrollTrigger.refresh();
    update(st.progress);
  };

  const step = (dir: 1 | -1) => {
    const w = viewport.clientWidth * 0.6;
    if (pinned() && st) {
      const range = st.end - st.start;
      const delta = (w / Math.max(1, maxX())) * range * dir;
      const y = Math.max(st.start, Math.min(st.end, scrollY + delta));
      const l = getLenis();
      if (l) l.scrollTo(y, { duration: 1 }); else scrollTo({ top: y, behavior: 'smooth' });
    } else viewport.scrollBy({ left: w * dir, behavior: reducedMotion() ? 'auto' : 'smooth' });
  };
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));

  // foco por teclado leva o item ao centro (desktop com pin)
  track.addEventListener('focusin', (e) => {
    if (!pinned() || !st) return;
    const li = (e.target as HTMLElement).closest<HTMLElement>('.g-item');
    if (!li) return;
    const itemX = li.offsetLeft + li.offsetWidth / 2 - viewport.clientWidth / 2;
    const p = Math.max(0, Math.min(1, itemX / Math.max(1, maxX())));
    const y = st.start + p * (st.end - st.start);
    const l = getLenis();
    if (l) l.scrollTo(y, { immediate: true }); else scrollTo({ top: y });
  });

  // ---- lightbox
  const lb = document.querySelector<HTMLDialogElement>('[data-lightbox]')!;
  const lbImg = lb.querySelector<HTMLImageElement>('[data-lb-img]')!;
  const lbCap = lb.querySelector<HTMLElement>('[data-lb-cap]')!;
  let cur = 0;
  let items: Work[] = list;
  let opener: HTMLElement | null = null;
  const show = (i: number) => {
    cur = (i + items.length) % items.length;
    const w = items[cur];
    lbImg.src = imgUrl(w.img, w.widths[1]);
    lbImg.alt = w.client ? `${w.kind} para ${w.client}` : w.kind;
    lbCap.innerHTML = `<b>${w.client ?? w.kind}</b> ${w.client ? w.kind : w.cat} <span>${cur + 1} / ${items.length}</span>`;
    if (!reducedMotion()) gsap.fromTo(lbImg, { opacity: 0, scale: 0.97 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'power3.out' });
  };
  track.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-i]');
    if (!b) return;
    opener = b;
    items = list;
    show(Number(b.dataset.i));
    lb.showModal();
    getLenis()?.stop();
  });
  lb.addEventListener('close', () => { getLenis()?.start(); opener?.focus({ preventScroll: true }); });
  openLightbox = (next, i, from) => { items = next; opener = from ?? null; show(i); lb.showModal(); getLenis()?.stop(); };
  lb.querySelector('[data-lb-close]')!.addEventListener('click', () => lb.close());
  lb.querySelector('[data-lb-prev]')!.addEventListener('click', () => show(cur - 1));
  lb.querySelector('[data-lb-next]')!.addEventListener('click', () => show(cur + 1));
  lb.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(cur - 1);
    if (e.key === 'ArrowRight') show(cur + 1);
  });
  lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
  let sx = 0;
  lb.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  lb.addEventListener('pointerup', (e) => {
    const dx = e.clientX - sx;
    if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1));
  });

  render();
  layout();
  addEventListener('resize', () => layout());
  addEventListener('load', () => layout());
}
