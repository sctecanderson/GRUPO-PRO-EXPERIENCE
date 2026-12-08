/*
 * Feedback sonoro sutil de interface via Web Audio API (zero dependências externas).
 * - Desativado por padrão (controlado em src/lib/prefs.ts e src/components/a11y.ts).
 * - Dois timbres distintos e discretos: hover (toque aéreo curto) e click (confirmação suave).
 * - Nunca dispara hover em dispositivos móveis/touch (exige pointerType === 'mouse' e hover fino).
 * - Respeita políticas de autoplay dos navegadores e falha em silêncio sem afetar a navegação.
 */

export type SoundKind = 'hover' | 'click';

const HOVER_SELECTOR = [
  '.btn',
  '.hdr__nav a',
  '.hdr__menu',
  '.hdr__tool',
  '.menu__nav a',
  '.tabs__btn',
  '.vl-index a',
  '.vl-seg label',
  '.filter__btn',
].join(', ');

const CLICK_SELECTOR = [
  HOVER_SELECTOR,
  '.a11y__opt',
  '.a11y__size button',
  '.a11y__seg button',
  '.a11y__restore',
  '.a11y__close',
  '.fab__btn',
  '.qty__btn',
  '.rollup',
].join(', ');

const EXCLUDED_SELECTOR = '.consent, [disabled], [aria-disabled="true"]';
const HOVER_COOLDOWN_MS = 75;
const CLICK_COOLDOWN_MS = 45;

let enabled = false;
let initialized = false;
let unlocked = false;
let audioCtx: AudioContext | null = null;
let lastHoverEl: Element | null = null;
let lastHoverAt = 0;
let lastClickAt = 0;

function canUseFineHover(): boolean {
  try {
    return typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
  } catch {
    return false;
  }
}

function getAudioContext(): AudioContext | null {
  if (audioCtx) return audioCtx;
  try {
    const win = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctor = win.AudioContext ?? win.webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
    return audioCtx;
  } catch {
    return null;
  }
}

function unlockContext() {
  if (!enabled || !canUseFineHover()) return;
  unlocked = true;
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => { /* navegador manteve bloqueado */ });
    }
  } catch { /* fallback silencioso */ }
}

function scheduleHover(ctx: AudioContext) {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(960, now);
  osc.frequency.exponentialRampToValueAtTime(680, now + 0.022);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1500, now);
  filter.Q.setValueAtTime(0.7, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.022, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.onended = () => {
    try {
      osc.disconnect();
      filter.disconnect();
      gain.disconnect();
    } catch { /* fallback silencioso */ }
  };

  osc.start(now);
  osc.stop(now + 0.032);
}

function scheduleClick(ctx: AudioContext) {
  const now = ctx.currentTime;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1800, now);
  filter.Q.setValueAtTime(0.6, now);
  filter.connect(ctx.destination);

  // corpo suave de confirmação
  const body = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  body.type = 'sine';
  body.frequency.setValueAtTime(520, now);
  body.frequency.exponentialRampToValueAtTime(300, now + 0.032);
  bodyGain.gain.setValueAtTime(0.0001, now);
  bodyGain.gain.linearRampToValueAtTime(0.042, now + 0.003);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
  body.connect(bodyGain);
  bodyGain.connect(filter);
  body.onended = () => {
    try {
      body.disconnect();
      bodyGain.disconnect();
      filter.disconnect();
    } catch { /* fallback silencioso */ }
  };
  body.start(now);
  body.stop(now + 0.042);

  // brilho tátil discreto
  const sheen = ctx.createOscillator();
  const sheenGain = ctx.createGain();
  sheen.type = 'triangle';
  sheen.frequency.setValueAtTime(1040, now);
  sheen.frequency.exponentialRampToValueAtTime(780, now + 0.018);
  sheenGain.gain.setValueAtTime(0.0001, now);
  sheenGain.gain.linearRampToValueAtTime(0.012, now + 0.002);
  sheenGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
  sheen.connect(sheenGain);
  sheenGain.connect(filter);
  sheen.onended = () => {
    try {
      sheen.disconnect();
      sheenGain.disconnect();
    } catch { /* fallback silencioso */ }
  };
  sheen.start(now);
  sheen.stop(now + 0.026);
}

export function playSound(kind: SoundKind): boolean {
  if (!enabled) return false;
  if (kind === 'hover' && (!canUseFineHover() || !unlocked)) return false;

  const nowMs = performance.now();
  if (kind === 'hover') {
    if (nowMs - lastHoverAt < HOVER_COOLDOWN_MS) return false;
  } else {
    if (nowMs - lastClickAt < CLICK_COOLDOWN_MS) return false;
    unlocked = true; // clique é gesto válido do visitante
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      if (kind === 'hover') return false; // nunca força autoplay no hover antes de gesto do usuário
      lastClickAt = nowMs;
      void ctx.resume().then(() => {
        if (enabled) scheduleClick(ctx);
      }).catch(() => { /* fallback silencioso */ });
      return true;
    }

    if (kind === 'hover') {
      lastHoverAt = nowMs;
      scheduleHover(ctx);
    } else {
      lastClickAt = nowMs;
      scheduleClick(ctx);
    }
    return true;
  } catch {
    return false;
  }
}

export function setSoundEnabled(next: boolean) {
  enabled = Boolean(next);
  if (!enabled) {
    lastHoverEl = null;
  }
}

export function initSound(initialEnabled: boolean) {
  setSoundEnabled(initialEnabled);
  if (initialized) return;
  initialized = true;

  document.addEventListener('pointerdown', unlockContext, { capture: true, passive: true });
  document.addEventListener('keydown', unlockContext, { capture: true, passive: true });

  document.addEventListener('pointerover', (e) => {
    if (!enabled || e.pointerType !== 'mouse' || !canUseFineHover()) return;
    const target = e.target instanceof Element ? e.target : null;
    const match = target?.closest(HOVER_SELECTOR) ?? null;
    if (!match || match.closest(EXCLUDED_SELECTOR)) {
      lastHoverEl = null;
      return;
    }
    if (match === lastHoverEl) return;
    lastHoverEl = match;
    playSound('hover');
  }, { passive: true });

  document.addEventListener('pointerout', (e) => {
    if (!lastHoverEl) return;
    const related = e.relatedTarget instanceof Node ? e.relatedTarget : null;
    if (!related || !lastHoverEl.contains(related)) {
      lastHoverEl = null;
    }
  }, { passive: true });

  document.addEventListener('click', (e) => {
    if (!enabled) return;
    const target = e.target instanceof Element ? e.target : null;
    if (!target || target.closest('[data-pref="sound"], [data-sound-toggle]')) return;
    const match = target.closest(CLICK_SELECTOR);
    if (!match || match.closest(EXCLUDED_SELECTOR)) return;
    playSound('click');
  }, { capture: true, passive: true });
}
