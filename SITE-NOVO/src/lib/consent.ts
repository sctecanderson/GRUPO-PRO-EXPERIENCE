// Consentimento de cookies (LGPD): nada não essencial carrega antes da escolha do visitante.
// Categorias: medição (Google Analytics 4, Microsoft Clarity) e marketing (Google Ads, Meta Pixel).
// A escolha fica no navegador do visitante (localStorage) e pode ser revista pelo link no footer.

export interface Consent { analytics: boolean; marketing: boolean; ts: string }

const KEY = 'gp-consent-v1';
type Listener = (c: Consent, previous: Consent | null) => void;
const listeners: Listener[] = [];

export function getConsent(): Consent | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Consent) : null;
  } catch { return null; }
}

function save(analytics: boolean, marketing: boolean) {
  const prev = getConsent();
  const c: Consent = { analytics, marketing, ts: new Date().toISOString() };
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* navegação privada: vale só para esta visita */ }
  listeners.forEach((fn) => fn(c, prev));
}

export const onConsentChange = (fn: Listener) => listeners.push(fn);

export function initConsent() {
  const box = document.createElement('section');
  box.className = 'consent';
  box.setAttribute('aria-label', 'Preferências de cookies');
  box.hidden = true;
  box.innerHTML = `
    <p class="consent__title">Cookies</p>
    <p class="consent__text">Usamos cookies de medição e de marketing somente com a sua autorização. Os necessários ao funcionamento do site estão sempre ativos. <a href="/privacidade.html">Política de privacidade</a></p>
    <div class="consent__prefs" hidden>
      <label class="consent__opt"><input type="checkbox" disabled checked> <span><b>Necessários</b> Funcionamento do site e desta escolha.</span></label>
      <label class="consent__opt"><input type="checkbox" data-c="analytics"> <span><b>Medição</b> Google Analytics 4 e Microsoft Clarity.</span></label>
      <label class="consent__opt"><input type="checkbox" data-c="marketing"> <span><b>Marketing</b> Google Ads e Meta Pixel.</span></label>
    </div>
    <div class="consent__actions">
      <button type="button" class="btn btn--accent btn--sm" data-act="all">Aceitar todos</button>
      <button type="button" class="btn btn--ghost btn--sm" data-act="none">Somente necessários</button>
      <button type="button" class="consent__link" data-act="custom" aria-expanded="false">Personalizar</button>
    </div>`;
  document.body.appendChild(box);

  const prefs = box.querySelector<HTMLElement>('.consent__prefs')!;
  const custom = box.querySelector<HTMLButtonElement>('[data-act="custom"]')!;
  const a = box.querySelector<HTMLInputElement>('[data-c="analytics"]')!;
  const m = box.querySelector<HTMLInputElement>('[data-c="marketing"]')!;

  const open = (withPrefs = false) => {
    const c = getConsent();
    a.checked = !!c?.analytics;
    m.checked = !!c?.marketing;
    prefs.hidden = !withPrefs;
    custom.setAttribute('aria-expanded', String(withPrefs));
    custom.textContent = withPrefs ? 'Salvar preferências' : 'Personalizar';
    box.hidden = false;
  };
  const close = () => { box.hidden = true; };

  box.addEventListener('click', (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'all') { save(true, true); close(); }
    if (act === 'none') { save(false, false); close(); }
    if (act === 'custom') {
      if (prefs.hidden) { open(true); a.focus(); } else { save(a.checked, m.checked); close(); }
    }
  });

  // reabrir pelo footer
  document.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-consent-open]')) { open(true); a.focus(); }
  });

  if (!getConsent()) open(false);
}
