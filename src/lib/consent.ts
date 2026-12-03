// Consentimento de cookies (LGPD): nada não essencial carrega antes da escolha do visitante.
// Categorias: medição (Google Analytics 4, Microsoft Clarity) e marketing (Google Ads, Meta Pixel, origem do contato).
// A escolha fica no navegador do visitante (localStorage) e pode ser revista pelo link no footer.
// A origem do contato tem aceite versionado: quem aceitou marketing antes desse texto é consultado só sobre ela.

export interface Consent {
  analytics: boolean; marketing: boolean; ts: string;
  /** resposta sobre o registro da origem do contato, para a versão do texto exibida */
  origin?: { v: number; granted: boolean; ts: string };
}

/** versão do texto sobre a origem do contato: se o texto mudar de sentido, aumente para pedir novo aceite */
const ORIGIN_VERSION = 1;
const originAnswer = (c: Consent | null) => (c?.origin?.v === ORIGIN_VERSION ? c.origin.granted : undefined);
/** origem só com marketing aceito E aceite do texto atual sobre a origem */
export const allowsOrigin = (c: Consent | null) => c?.marketing === true && originAnswer(c) === true;
/** aceitou marketing antes do texto sobre a origem e ainda não respondeu */
const originPending = (c: Consent | null) => c?.marketing === true && originAnswer(c) === undefined;

const KEY = 'gp-consent-v1';
type Listener = (c: Consent, previous: Consent | null) => void;
const listeners: Listener[] = [];

export function getConsent(): Consent | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Consent) : null;
  } catch { return null; }
}

function write(c: Consent, prev: Consent | null) {
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* navegação privada: vale só para esta visita */ }
  listeners.forEach((fn) => fn(c, prev));
}

const originRecord = (granted: boolean) => ({ v: ORIGIN_VERSION, granted, ts: new Date().toISOString() });

function save(analytics: boolean, marketing: boolean, origin: boolean | undefined) {
  const c: Consent = { analytics, marketing, ts: new Date().toISOString() };
  if (origin !== undefined) c.origin = originRecord(origin);
  write(c, getConsent());
}

/** responde só sobre a origem: as demais preferências e a data delas ficam como estavam */
function answerOrigin(granted: boolean) {
  const prev = getConsent();
  if (prev) write({ ...prev, origin: originRecord(granted) }, prev);
}

export const onConsentChange = (fn: Listener) => listeners.push(fn);

export function initConsent() {
  const box = document.createElement('section');
  box.className = 'consent';
  box.setAttribute('aria-label', 'Preferências de cookies');
  box.hidden = true;
  box.innerHTML = `
    <div class="consent__view" data-view="main">
    <p class="consent__title">Cookies</p>
    <p class="consent__text">Usamos cookies de medição e de marketing somente com a sua autorização. Os necessários ao funcionamento do site estão sempre ativos. <a href="/privacidade.html">Política de privacidade</a></p>
    <div class="consent__prefs" hidden>
      <label class="consent__opt"><input type="checkbox" disabled checked> <span><b>Necessários</b> Funcionamento do site e desta escolha.</span></label>
      <label class="consent__opt"><input type="checkbox" data-c="analytics"> <span><b>Medição</b> Google Analytics 4 e Microsoft Clarity.</span></label>
      <label class="consent__opt"><input type="checkbox" data-c="marketing"> <span><b>Marketing</b> Google Ads, Meta Pixel e registro da origem do contato, que permite identificar o canal e a campanha de origem quando você inicia uma conversa pelo WhatsApp.</span></label>
    </div>
    <div class="consent__actions">
      <button type="button" class="btn btn--accent btn--sm" data-act="all">Aceitar todos</button>
      <button type="button" class="btn btn--ghost btn--sm" data-act="none">Somente necessários</button>
      <button type="button" class="consent__link" data-act="custom" aria-expanded="false">Personalizar</button>
    </div>
    </div>
    <div class="consent__view" data-view="origin" hidden>
    <p class="consent__title">Origem do contato</p>
    <p class="consent__text">A categoria Marketing, que você já tinha aceitado, passou a incluir o registro da origem do contato, que permite identificar o canal e a campanha de origem quando você inicia uma conversa pelo WhatsApp. Você autoriza esse registro? Suas outras escolhas continuam como estão. <a href="/privacidade.html">Política de privacidade</a></p>
    <div class="consent__actions">
      <button type="button" class="btn btn--accent btn--sm" data-act="origin-yes">Autorizar</button>
      <button type="button" class="btn btn--ghost btn--sm" data-act="origin-no">Não autorizar</button>
    </div>
    </div>`;
  document.body.appendChild(box);

  const prefs = box.querySelector<HTMLElement>('.consent__prefs')!;
  const custom = box.querySelector<HTMLButtonElement>('[data-act="custom"]')!;
  const a = box.querySelector<HTMLInputElement>('[data-c="analytics"]')!;
  const m = box.querySelector<HTMLInputElement>('[data-c="marketing"]')!;

  const show = (view: 'main' | 'origin') => {
    box.querySelectorAll<HTMLElement>('[data-view]').forEach((el) => { el.hidden = el.dataset.view !== view; });
    box.classList.toggle('consent--origin', view === 'origin');
    box.hidden = false;
  };
  // no celular os botões flutuantes sobem acima do aviso menor (floating.css): a altura acompanha o texto e as fontes
  new ResizeObserver(() => document.body.style.setProperty('--consent-h', `${box.offsetHeight}px`)).observe(box);
  const open = (withPrefs = false) => {
    const c = getConsent();
    a.checked = !!c?.analytics;
    m.checked = !!c?.marketing;
    prefs.hidden = !withPrefs;
    custom.setAttribute('aria-expanded', String(withPrefs));
    custom.textContent = withPrefs ? 'Salvar preferências' : 'Personalizar';
    show('main');
  };
  const close = () => { box.hidden = true; };

  box.addEventListener('click', (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'all') { save(true, true, true); close(); }
    if (act === 'none') { save(false, false, false); close(); }
    if (act === 'custom') {
      if (prefs.hidden) { open(true); a.focus(); return; }
      const prev = getConsent();
      // marketing que já vinha marcado não vale como resposta nova sobre a origem
      const origin = !m.checked ? false : prev?.marketing ? originAnswer(prev) : true;
      save(a.checked, m.checked, origin);
      if (originPending(getConsent())) show('origin'); else close();
    }
    if (act === 'origin-yes' || act === 'origin-no') { answerOrigin(act === 'origin-yes'); close(); }
  });

  // reabrir pelo footer
  document.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-consent-open]')) { open(true); a.focus(); }
  });

  if (!getConsent()) open(false);
  else if (originPending(getConsent())) show('origin');
}
