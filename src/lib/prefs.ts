/*
 * Preferências do visitante (tema e acessibilidade), salvas em localStorage.
 * O mesmo cálculo roda antes da primeira pintura num script inline no <head> de cada página
 * (index, 404, privacidade): nenhum flash de tema, tamanho de texto ou animação.
 *
 * Movimento: fonte única do site. O padrão no primeiro acesso é 'on' (Ativadas); `motion: 'auto'` segue
 * prefers-reduced-motion; 'off' desativa. A escolha salva pelo visitante sempre prevalece. O resultado vira a classe `.rm` no <html>, que todas as cenas
 * já respeitam (lib/motion.ts → reducedMotion()).
 */

export interface Prefs {
  theme: 'dark' | 'light';
  text: number; // índice em TEXT_STEPS
  font: boolean; // fonte de fácil leitura
  spacing: boolean; // espaçamento de linhas, letras e palavras
  contrast: boolean;
  links: boolean;
  cursor: boolean;
  motion: 'auto' | 'on' | 'off';
  sound: boolean; // feedback sonoro sutil de interface (ativado por padrão; respeita escolha do visitante)
}

export const KEY = 'gp-prefs';
export const TEXT_STEPS = [0.9, 1, 1.15, 1.3];
export const DEFAULTS: Prefs = { theme: 'dark', text: 1, font: false, spacing: false, contrast: false, links: false, cursor: false, motion: 'on', sound: true };

export function readPrefs(): Prefs {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<Prefs>) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function savePrefs(p: Prefs) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* navegação privada: só a sessão atual */ }
}

export const systemReduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const motionOff = (p: Prefs) => p.motion === 'off' || (p.motion === 'auto' && systemReduced());

/** Aplica tudo, menos o movimento (que exige recarregar as cenas). Mesmo efeito do script do <head>. */
export function applyPrefs(p: Prefs) {
  const h = document.documentElement;
  h.dataset.theme = p.theme;
  h.style.fontSize = `${(TEXT_STEPS[p.text] ?? 1) * 100}%`;
  h.classList.toggle('a11y-font', p.font);
  h.classList.toggle('a11y-spacing', p.spacing);
  h.classList.toggle('a11y-contrast', p.contrast);
  h.classList.toggle('a11y-links', p.links);
  h.classList.toggle('a11y-cursor', p.cursor);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', p.theme === 'light' ? '#F0F2F0' : '#0C0E0D');
}
