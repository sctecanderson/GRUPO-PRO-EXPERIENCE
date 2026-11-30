import { gsap, ScrollTrigger, reducedMotion } from './motion';

/*
 * Velocímetro da jornada do veículo.
 * Entrada: a distância que o carro realmente percorre na tela (cada cena informa o
 * acumulado em "comprimentos de carro"). Como o carro é movido pelo scrub da rolagem,
 * a leitura é a velocidade real da rolagem, já sincronizada com o carro e as rodas.
 * 1 comprimento de carro/s ≈ 4,5 m/s ≈ 16 km/h; ganho de leitura ~1,5× para a rolagem
 * comum (≈1 tela/s) marcar 50–70 km/h.
 */
const KMH_PER_LEN = 24;
const MAX = 199;
const TAU_UP = 0.18; // s — aceleração
const TAU_DOWN = 0.42; // s — desaceleração progressiva até 00

const last = new Map<string, number>();
let pending = 0;

/** Cena informa a distância acumulada do carro (em comprimentos de carro). */
export function reportTravel(id: string, lengths: number) {
  const prev = last.get(id);
  last.set(id, lengths);
  const d = prev === undefined ? 0 : Math.abs(lengths - prev);
  // saltos (redimensionar, atalho do menu) não são movimento: ignora mais de 3 comprimentos num só quadro
  if (d < 3) pending += d;
}

export function initSpeedo() {
  const el = document.querySelector<HTMLElement>('[data-speedo]');
  const val = el?.querySelector<HTMLElement>('[data-speedo-val]');
  const wrap = document.querySelector<HTMLElement>('[data-wrap]');
  const road = document.querySelector<HTMLElement>('[data-road]');
  if (!el || !val || !wrap || !road || reducedMotion()) return;

  // visível da entrada do carro (início da cena do veículo) até o rolo começar a subir na pista
  ScrollTrigger.create({
    trigger: wrap,
    start: 'top top',
    endTrigger: road,
    end: () => road.offsetTop + Number(road.dataset.rollAt ?? 0.84) * (road.offsetHeight - innerHeight),
    toggleClass: { targets: el, className: 'is-on' },
  });

  let raw = 0; // média curta da leitura bruta: absorve quadros sem atualização do scrub
  let speed = 0;
  let shown = -1;
  gsap.ticker.add((_t, deltaMs) => {
    const dt = Math.min(0.1, Math.max(0.001, deltaMs / 1000));
    raw += ((pending / dt) * KMH_PER_LEN - raw) * (1 - Math.exp(-dt / 0.09));
    pending = 0;
    const target = raw < 0.3 ? 0 : Math.min(MAX, raw);
    const tau = target > speed ? TAU_UP : TAU_DOWN;
    speed += (target - speed) * (1 - Math.exp(-dt / tau));
    if (speed < 0.5 && target === 0) speed = 0;
    const n = Math.round(speed);
    if (n !== shown) {
      shown = n;
      val.textContent = String(n).padStart(2, '0');
      el.style.setProperty('--speed', String(n / MAX));
    }
  });
}
