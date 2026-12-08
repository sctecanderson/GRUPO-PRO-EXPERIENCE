import { ScrollTrigger } from '../lib/motion';
import { applyPrefs, DEFAULTS, readPrefs, savePrefs, systemReduced, TEXT_STEPS, type Prefs } from '../lib/prefs';
import { initSound, playSound, setSoundEnabled } from '../lib/sound';

/*
 * Header: alternância de tema (sol/lua) e painel de acessibilidade.
 * Painel não modal (role="dialog", aria-modal="false"): abre logo abaixo do botão, Escape fecha e devolve o foco,
 * clique fora fecha. Tudo salvo em localStorage (lib/prefs.ts) e restaurado antes da primeira pintura.
 */

const ICON = {
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true" data-theme-icon="sun"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>',
  moon: '<svg viewBox="0 0 24 24" aria-hidden="true" data-theme-icon="moon"><path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.6 8.6 0 1 0 11.1 11.1Z"/></svg>',
  // símbolo universal de acessibilidade
  a11y: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="7.2" r="1.5" class="fill"/><path d="M7 9.6l5 1.2 5-1.2M12 10.8v3.4M12 14.2l-2.6 4.4M12 14.2l2.6 4.4"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24" aria-hidden="true" data-sound-icon="on"><path d="M11 5.5 6.8 9H3.8a.8.8 0 0 0-.8.8v4.4a.8.8 0 0 0 .8.8h3l4.2 3.5V5.5Z"/><path d="M15.4 8.8a4.6 4.6 0 0 1 0 6.4"/><path d="M18.2 6.2a8.2 8.2 0 0 1 0 11.6"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" aria-hidden="true" data-sound-icon="off"><path d="M11 5.5 6.8 9H3.8a.8.8 0 0 0-.8.8v4.4a.8.8 0 0 0 .8.8h3l4.2 3.5V5.5Z"/><path d="m15.5 9.5 5 5M20.5 9.5l-5 5"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

const TOGGLES: { key: 'font' | 'spacing' | 'contrast' | 'links' | 'cursor'; label: string; hint: string; group: 'text' | 'visual' }[] = [
  { key: 'font', label: 'Fonte de fácil leitura', hint: 'Letras mais abertas no texto corrido', group: 'text' },
  { key: 'spacing', label: 'Espaçamento ampliado', hint: 'Mais espaço entre linhas, letras e palavras', group: 'text' },
  { key: 'contrast', label: 'Alto contraste', hint: 'Textos e bordas mais fortes', group: 'visual' },
  { key: 'links', label: 'Destacar links', hint: 'Links sublinhados e marcados', group: 'visual' },
  { key: 'cursor', label: 'Cursor ampliado', hint: 'Ponteiro maior', group: 'visual' },
];

export function initA11y() {
  const actions = document.querySelector<HTMLElement>('.hdr__actions');
  if (!actions) return;
  let prefs = readPrefs();
  initSound(prefs.sound);

  // ---- botões do header
  const themeBtn = document.createElement('button');
  themeBtn.type = 'button';
  themeBtn.className = 'btn-icon hdr__tool hdr__theme';
  themeBtn.dataset.themeToggle = '';
  themeBtn.innerHTML = '<span class="hdr__theme-knob" aria-hidden="true"></span><span class="hdr__theme-txt"><span class="hdr__theme-l1">MODO</span><span class="hdr__theme-l2"></span></span>';
  const themeKnob = themeBtn.querySelector<HTMLElement>('.hdr__theme-knob')!;
  const themeL2 = themeBtn.querySelector<HTMLElement>('.hdr__theme-l2')!;
  const soundBtn = document.createElement('button');
  soundBtn.type = 'button';
  soundBtn.className = 'btn-icon hdr__tool hdr__sound';
  soundBtn.dataset.soundToggle = '';
  soundBtn.setAttribute('aria-pressed', 'false');
  const a11yBtn = document.createElement('button');
  a11yBtn.type = 'button';
  a11yBtn.className = 'btn-icon hdr__tool';
  a11yBtn.dataset.a11yToggle = '';
  a11yBtn.setAttribute('aria-expanded', 'false');
  a11yBtn.setAttribute('aria-controls', 'a11y-panel');
  a11yBtn.setAttribute('aria-label', 'Acessibilidade');
  a11yBtn.dataset.tip = 'Acessibilidade';
  a11yBtn.innerHTML = ICON.a11y;
  actions.prepend(themeBtn, a11yBtn, soundBtn);

  // ---- painel
  const panel = document.createElement('div');
  panel.className = 'a11y';
  panel.id = 'a11y-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'false');
  panel.setAttribute('aria-labelledby', 'a11y-title');
  panel.setAttribute('data-lenis-prevent', '');
  panel.hidden = true;
  const toggle = (t: (typeof TOGGLES)[number]) =>
    `<button type="button" class="a11y__opt" data-pref="${t.key}" aria-pressed="false"><span><b>${t.label}</b><small>${t.hint}</small></span><i aria-hidden="true"></i></button>`;
  panel.innerHTML = `
    <div class="a11y__head">
      <h2 id="a11y-title">Acessibilidade</h2>
      <button type="button" class="a11y__close" data-a11y-close aria-label="Fechar painel de acessibilidade">${ICON.close}</button>
    </div>
    <section class="a11y__group" aria-labelledby="a11y-g-text">
      <h3 id="a11y-g-text">Texto</h3>
      <div class="a11y__size" role="group" aria-label="Tamanho do texto">
        <button type="button" data-size="-1" aria-label="Diminuir texto">A−</button>
        <output data-size-out aria-live="polite">100%</output>
        <button type="button" data-size="1" aria-label="Aumentar texto">A+</button>
        <button type="button" data-size="0" class="a11y__reset-size">Padrão</button>
      </div>
      ${TOGGLES.filter((t) => t.group === 'text').map(toggle).join('')}
    </section>
    <section class="a11y__group" aria-labelledby="a11y-g-visual">
      <h3 id="a11y-g-visual">Visual</h3>
      <div class="a11y__seg" role="radiogroup" aria-label="Tema">
        <button type="button" role="radio" data-theme-set="dark">Escuro</button>
        <button type="button" role="radio" data-theme-set="light">Claro</button>
      </div>
      ${TOGGLES.filter((t) => t.group === 'visual').map(toggle).join('')}
    </section>
    <section class="a11y__group" aria-labelledby="a11y-g-motion">
      <h3 id="a11y-g-motion">Animações</h3>
      <div class="a11y__seg a11y__seg--3" role="radiogroup" aria-label="Animações">
        <button type="button" role="radio" data-motion-set="auto">Automático</button>
        <button type="button" role="radio" data-motion-set="on">Ativadas</button>
        <button type="button" role="radio" data-motion-set="off">Desativadas</button>
      </div>
      <p class="a11y__note" data-motion-note></p>
    </section>
    <div class="a11y__foot">
      <button type="button" class="a11y__restore" data-a11y-restore>Restaurar padrões</button>
    </div>
    <p class="sr" aria-live="polite" data-a11y-status></p>`;
  document.body.append(panel);

  const status = panel.querySelector<HTMLElement>('[data-a11y-status]')!;
  const say = (msg: string) => { status.textContent = ''; requestAnimationFrame(() => { status.textContent = msg; }); };

  let refreshT = 0;
  const relayout = () => { clearTimeout(refreshT); refreshT = window.setTimeout(() => ScrollTrigger.refresh(), 250); };

  const sync = () => {
    const light = prefs.theme === 'light';
    const nextIcon = light ? 'sun' : 'moon';
    if (themeKnob.dataset.icon !== nextIcon) {
      themeKnob.innerHTML = light ? ICON.sun : ICON.moon;
      themeKnob.dataset.icon = nextIcon;
    }
    themeL2.textContent = light ? 'CLARO' : 'ESCURO';
    const action = light ? 'Ativar tema escuro' : 'Ativar tema claro';
    themeBtn.setAttribute('aria-label', action);
    themeBtn.setAttribute('aria-pressed', String(light));
    themeBtn.dataset.themeState = light ? 'light' : 'dark';
    themeBtn.dataset.tip = action;
    const soundOn = prefs.sound === true;
    const nextSoundIcon = soundOn ? 'on' : 'off';
    if (soundBtn.dataset.icon !== nextSoundIcon) {
      soundBtn.innerHTML = soundOn ? ICON.soundOn : ICON.soundOff;
      soundBtn.dataset.icon = nextSoundIcon;
    }
    const soundAction = soundOn ? 'Desativar sons de interface' : 'Ativar sons de interface';
    soundBtn.setAttribute('aria-label', soundAction);
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    soundBtn.dataset.tip = soundAction;
    panel.querySelector('[data-size-out]')!.textContent = `${Math.round(TEXT_STEPS[prefs.text] * 100)}%`;
    panel.querySelector<HTMLButtonElement>('[data-size="-1"]')!.disabled = prefs.text <= 0;
    panel.querySelector<HTMLButtonElement>('[data-size="1"]')!.disabled = prefs.text >= TEXT_STEPS.length - 1;
    panel.querySelectorAll<HTMLButtonElement>('[data-pref]').forEach((b) => b.setAttribute('aria-pressed', String(prefs[b.dataset.pref as keyof Prefs] === true)));
    panel.querySelectorAll<HTMLButtonElement>('[data-theme-set]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.themeSet === prefs.theme)));
    panel.querySelectorAll<HTMLButtonElement>('[data-motion-set]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.motionSet === prefs.motion)));
    const motionNote = prefs.motion === 'auto'
      ? `Segue a configuração do seu sistema (${systemReduced() ? 'movimento reduzido' : 'animações ativas'}). `
      : prefs.motion === 'on' && systemReduced() ? 'Seu sistema pede movimento reduzido: para parar as animações, escolha Desativadas. ' : '';
    panel.querySelector('[data-motion-note]')!.textContent = `${motionNote}Ao mudar, a página recarrega no mesmo ponto.`;
  };

  const commit = (next: Prefs, msg: string, layout = false) => {
    prefs = next;
    savePrefs(prefs);
    applyPrefs(prefs);
    setSoundEnabled(prefs.sound);
    sync();
    say(msg);
    if (layout) relayout();
  };

  const setTheme = (theme: Prefs['theme']) => {
    if (theme === prefs.theme) return;
    const h = document.documentElement;
    if (!h.classList.contains('rm')) {
      h.classList.add('theme-anim');
      window.setTimeout(() => h.classList.remove('theme-anim'), 420);
    }
    commit({ ...prefs, theme }, theme === 'light' ? 'Tema claro ativado' : 'Tema escuro ativado');
  };

  // movimento: as cenas são montadas uma vez → recarrega no mesmo trecho da página
  const setMotion = (motion: Prefs['motion']) => {
    if (motion === prefs.motion) return;
    prefs = { ...prefs, motion };
    savePrefs(prefs);
    const mid = innerHeight / 2;
    const sec = Array.from(document.querySelectorAll<HTMLElement>('main > section[id], footer')).find((s) => {
      const r = s.getBoundingClientRect();
      return r.top <= mid && r.bottom >= mid;
    });
    try { sessionStorage.setItem('gp-restore', JSON.stringify({ id: sec?.id ?? '', a11y: true })); } catch { /* ignore */ }
    history.scrollRestoration = 'manual'; // a altura das cenas muda: a posição é restaurada pela seção, não pelos pixels
    location.reload();
  };

  // ---- abrir / fechar
  let open = false;
  const setOpen = (v: boolean, focusBtn = false) => {
    open = v;
    panel.hidden = !v;
    a11yBtn.setAttribute('aria-expanded', String(v));
    if (v) {
      sync();
      panel.querySelector<HTMLElement>('[data-size="1"]:not(:disabled), [data-size="-1"]')?.focus();
    } else if (focusBtn) a11yBtn.focus();
  };

  const toggleSound = () => {
    const on = !prefs.sound;
    commit({ ...prefs, sound: on }, on ? 'Sons de interface ativados' : 'Sons de interface desativados');
    if (on) playSound('click');
  };

  themeBtn.addEventListener('click', () => setTheme(prefs.theme === 'light' ? 'dark' : 'light'));
  soundBtn.addEventListener('click', toggleSound);
  a11yBtn.addEventListener('click', () => setOpen(!open));
  // contém a rolagem dentro do painel sem vazar para a página ao fundo (mouse, trackpad e Lenis)
  panel.addEventListener('wheel', (e) => {
    e.stopPropagation();
    const atTop = panel.scrollTop <= 0 && e.deltaY < 0;
    const atBottom = panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 1 && e.deltaY > 0;
    if (atTop || atBottom || panel.scrollHeight <= panel.clientHeight) {
      e.preventDefault();
    }
  }, { passive: false });
  panel.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-a11y-close]')) return setOpen(false, true);
    const size = t.closest<HTMLButtonElement>('[data-size]');
    if (size) {
      const d = Number(size.dataset.size);
      const text = d === 0 ? 1 : Math.max(0, Math.min(TEXT_STEPS.length - 1, prefs.text + d));
      return commit({ ...prefs, text }, `Tamanho do texto: ${Math.round(TEXT_STEPS[text] * 100)}%`, true);
    }
    const pref = t.closest<HTMLButtonElement>('[data-pref]');
    if (pref) {
      const key = pref.dataset.pref as (typeof TOGGLES)[number]['key'];
      const on = !prefs[key];
      const label = TOGGLES.find((x) => x.key === key)!.label;
      return commit({ ...prefs, [key]: on }, `${label} ${on ? 'ativado' : 'desativado'}`, key === 'font' || key === 'spacing');
    }
    const th = t.closest<HTMLButtonElement>('[data-theme-set]');
    if (th) return setTheme(th.dataset.themeSet as Prefs['theme']);
    const mo = t.closest<HTMLButtonElement>('[data-motion-set]');
    if (mo) return setMotion(mo.dataset.motionSet as Prefs['motion']);
    if (t.closest('[data-a11y-restore]')) {
      const motionChanged = prefs.motion !== DEFAULTS.motion;
      commit({ theme: prefs.theme, text: 1, font: false, spacing: false, contrast: false, links: false, cursor: false, motion: prefs.motion, sound: DEFAULTS.sound }, 'Preferências restauradas', true);
      if (motionChanged) setMotion(DEFAULTS.motion);
    }
  });
  // radiogroups: setas do teclado
  panel.addEventListener('keydown', (e) => {
    const r = (e.target as HTMLElement).closest<HTMLButtonElement>('[role="radio"]');
    if (!r || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    const all = Array.from(r.parentElement!.querySelectorAll<HTMLButtonElement>('[role="radio"]'));
    const n = all[(all.indexOf(r) + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length];
    e.preventDefault();
    n.focus();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false, true); } });
  document.addEventListener('pointerdown', (e) => {
    if (open && !panel.contains(e.target as Node) && !a11yBtn.contains(e.target as Node)) setOpen(false);
  });

  sync();

  // depois de recarregar por troca de animações: volta ao mesmo trecho e reabre o painel
  try {
    const r = JSON.parse(sessionStorage.getItem('gp-restore') || 'null') as { id: string; a11y: boolean } | null;
    sessionStorage.removeItem('gp-restore');
    if (r) {
      history.scrollRestoration = 'manual';
      const back = () => {
        ScrollTrigger.refresh();
        const el = r.id ? document.getElementById(r.id) : null;
        if (el) window.scrollTo(0, el.getBoundingClientRect().top + scrollY);
      };
      addEventListener('load', () => {
        back();
        window.setTimeout(back, 400); // depois de imagens/fontes ajustarem a altura
        if (r.a11y) setOpen(true);
        say(document.documentElement.classList.contains('rm') ? 'Animações desativadas' : 'Animações ativadas');
      }, { once: true });
    }
  } catch { /* ignore */ }
}
