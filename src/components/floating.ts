import { waLink } from '../content/site';
import { getLenis, reducedMotion } from '../lib/motion';
import { kommoAvailable, startKommoChat } from './kommo';
import { mascotHead } from '../assistente/mascote';
import type { ChatHandle } from '../assistente/chat';

/*
 * Botões flutuantes (canto inferior direito), iguais em todas as páginas que chamam initFloating():
 *   1. WhatsApp: abre/fecha o convite do Assistente PRO (não abre conversa sozinho).
 *   2. Voltar ao topo: aparece após ~400px; Lenis quando ativo, rolagem imediata com animações desativadas.
 * Assistente PRO: convite visual sem IA, sem backend. Aparece sozinho uma vez por sessão (~12 s), nunca reabre
 * sozinho depois de fechado, não aparece sobre menu/painel de acessibilidade/aviso de cookies.
 * Conversa guiada (src/assistente/): abre somente no clique em "Iniciar conversa"; o código dela
 * só é baixado nesse momento.
 * Chat no site (components/kommo.ts): só existe com o código do Kommo preenchido; carrega apenas no clique em
 * "Conversar aqui no site". Sem o código, o convite continua somente com o WhatsApp.
 * Conversão: o link do convite usa data-wa-static → mesmo evento de lib/analytics.ts (só com consentimento).
 */

const SESSION_KEY = 'gp-assist';
const AUTO_DELAY = 12000;
const SHOW_AFTER = 400;

const COPY = {
  site: {
    text: 'Olá! 👋 Precisa de ajuda para escolher o produto ideal para sua marca? Nossa equipe está pronta para ajudar!',
    wa: 'Olá! Estou visitando o site do Grupo PRO e gostaria de saber mais sobre os produtos e serviços.',
  },
  valores: {
    text: 'Olá! 👋 Está em dúvida sobre qual tamanho de Backdrop escolher? Podemos ajudar você a encontrar a opção ideal para seu evento.',
    wa: 'Olá! Estou consultando os valores do Grupo PRO e gostaria de ajuda para escolher o produto ideal para meu evento.',
  },
};

const WA_OPTIONS = [
  { id: 'backdrop', label: 'Backdrop', msg: 'Olá! Vim pelo site do Grupo PRO e quero um orçamento de um Backdrop.' },
  { id: 'balcao', label: 'Balcão', msg: 'Olá! Vim pelo site do Grupo PRO e quero um orçamento de um Balcão.' },
  { id: 'banner', label: 'Banner', msg: 'Olá! Vim pelo site do Grupo PRO e quero um orçamento de um Banner.' },
  { id: 'adesivos', label: 'Adesivos', msg: 'Olá! Vim pelo site do Grupo PRO e quero um orçamento de Adesivos.' },
  { id: 'placa-fachada', label: 'Placa ou Fachada', msg: 'Olá! Vim pelo site do Grupo PRO e quero um orçamento de uma Placa ou Fachada.' },
  { id: 'outro', label: 'Outro assunto', msg: 'Olá! Vim pelo site do Grupo PRO e gostaria de falar sobre outro assunto.' },
] as const;

const ICON = {
  wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2a9.7 9.7 0 0 0-8.4 14.6L2.3 21.8l5.1-1.3A9.7 9.7 0 1 0 12 2.2Zm0 17.7a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 19.9Zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8.9c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.6.3 2.7 2.7 0 0 0-.9 2c0 1.2.9 2.4 1 2.5.1.2 1.7 2.7 4.2 3.8 1.6.7 2.2.7 3 .6.5-.1 1.4-.6 1.6-1.2.2-.6.2-1 .1-1.2l-.5-.3Z"/></svg>',
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
  headset: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4" height="6" rx="1.6"/><rect x="17" y="13" width="4" height="6" rx="1.6"/><path d="M19 19v.5a2.5 2.5 0 0 1-2.5 2.5H13"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>',
};

/** há escolhas guardadas nesta aba (src/assistente/chat.ts) */
const hasConversation = () => { try { return sessionStorage.getItem('gp-assist-chat') !== null; } catch { return false; } };

const session = {
  get: () => { try { return sessionStorage.getItem(SESSION_KEY); } catch { return null; } },
  set: (v: string) => { try { sessionStorage.setItem(SESSION_KEY, v); } catch { /* navegação privada */ } },
};

export function initFloating() {
  const copy = document.body.dataset.page === 'valores' ? COPY.valores : COPY.site;

  const root = document.createElement('div');
  root.className = 'fab';
  root.innerHTML = `
    <section class="fab__assist" id="assistente-pro" role="dialog" aria-modal="false" aria-labelledby="assist-title" hidden>
      <header class="fab__assist-head">
        <span class="fab__avatar" aria-hidden="true">${mascotHead('fab')}</span>
        <span><b id="assist-title">Assistente PRO</b><small>Atendimento comercial</small></span>
        <button type="button" class="fab__close" data-assist-close aria-label="Fechar convite do Assistente PRO">${ICON.close}</button>
      </header>
      <div class="fab__main" data-assist-main>
        <p class="fab__msg">${copy.text}</p>
        <button type="button" class="fab__start" data-assist-start>${ICON.headset}<span>${hasConversation() ? 'Continuar a conversa' : 'Iniciar conversa'}</span></button>
        ${kommoAvailable ? `<button type="button" class="fab__cta fab__cta--site" data-assist-chat>${ICON.headset}<span>Conversar aqui no site</span></button>
        <div class="fab__chat" hidden>
          <p class="fab__status" role="status">Carregando o atendimento…</p>
          <div class="fab__frame" id="gp-kommo-chat" tabindex="-1" data-lenis-prevent></div>
        </div>` : ''}
        <button type="button" class="fab__cta" data-assist-wa aria-expanded="false" aria-controls="fab-wa-picker">${ICON.wa}<span>Conversar pelo WhatsApp</span></button>
        ${kommoAvailable ? '<p class="fab__note">O chat no site é fornecido pela Kommo e só é carregado se você escolher essa opção. <a href="/privacidade.html#chat">Política de privacidade</a></p>' : ''}
      </div>
      <div class="fab__wa-picker" id="fab-wa-picker" data-wa-picker hidden>
        <div class="fab__wa-head">
          <button type="button" class="fab__wa-back" data-wa-back aria-label="Voltar">${ICON.back}<span>Voltar</span></button>
          <p class="fab__wa-title">Escolha o produto para falar no WhatsApp:</p>
        </div>
        <div class="fab__wa-grid" role="group" aria-label="Produtos para orçamento no WhatsApp">
          ${WA_OPTIONS.map((o) => `<a class="fab__wa-opt" href="${waLink(o.msg, { produto: o.id })}" target="_blank" rel="noopener" data-wa-static data-wa-opt="${o.id}"><span>${o.label}</span>${ICON.wa}</a>`).join('')}
        </div>
      </div>
    </section>
    <button type="button" class="fab__btn fab__btn--wa" data-assist-toggle aria-expanded="false" aria-controls="assistente-pro" aria-label="Fale com nossa equipe pelo WhatsApp">
      ${ICON.wa}<span class="fab__tip" aria-hidden="true">Fale com nossa equipe</span>
    </button>
    <button type="button" class="fab__btn fab__btn--top" data-to-top aria-label="Voltar ao topo" tabindex="-1">
      ${ICON.up}<span class="fab__tip" aria-hidden="true">Voltar ao topo</span>
    </button>`;
  document.body.appendChild(root);

  const assist = root.querySelector<HTMLElement>('.fab__assist')!;
  const toggle = root.querySelector<HTMLButtonElement>('[data-assist-toggle]')!;
  const top = root.querySelector<HTMLButtonElement>('[data-to-top]')!;
  const hdr = document.querySelector<HTMLElement>('.hdr');
  const contact = document.querySelector<HTMLElement>('#contato');
  const footer = document.querySelector<HTMLElement>('footer');
  let autoOpened = false;

  const contactVisible = () => {
    if (!contact) return false;
    const r = contact.getBoundingClientRect();
    return r.height > 0 && r.top < innerHeight && r.bottom > 0;
  };
  const isFormField = (el: Element | null) =>
    !!el && el.matches('input, select, textarea') && !root.contains(el) && !el.closest('#assistente-chat');

  // ---- escolha de produto antes de abrir o WhatsApp
  const mainView = root.querySelector<HTMLElement>('[data-assist-main]')!;
  const waBtn = root.querySelector<HTMLButtonElement>('[data-assist-wa]')!;
  const waPicker = root.querySelector<HTMLElement>('[data-wa-picker]')!;
  const waBack = root.querySelector<HTMLButtonElement>('[data-wa-back]')!;

  const setWaPicker = (show: boolean, focus = false) => {
    mainView.hidden = show;
    waPicker.hidden = !show;
    waBtn.setAttribute('aria-expanded', String(show));
    if (focus) {
      (show ? waPicker.querySelector<HTMLElement>('[data-wa-opt]') : waBtn)?.focus({ preventScroll: true });
    }
    update();
  };
  waBtn.addEventListener('click', () => { autoOpened = false; setWaPicker(true, true); });
  waBack.addEventListener('click', () => setWaPicker(false, true));

  // ---- convite
  const setOpen = (v: boolean, focus = false) => {
    if (!v) setWaPicker(false);
    assist.hidden = !v;
    toggle.setAttribute('aria-expanded', String(v));
    root.classList.toggle('is-open', v);
    if (v && focus) assist.querySelector<HTMLElement>(root.classList.contains('is-chat') ? '.fab__frame' : '.fab__start')!.focus({ preventScroll: true });
    update();
  };
  const close = () => { autoOpened = false; setOpen(false); session.set('closed'); };

  toggle.addEventListener('click', () => {
    const open = assist.hidden === true;
    autoOpened = false;
    setOpen(open, open);
    if (!open) session.set('closed');
  });
  root.querySelector('[data-assist-close]')!.addEventListener('click', () => { close(); toggle.focus(); });
  assist.addEventListener('keydown', (e) => { if (e.key === 'Escape') { close(); toggle.focus(); } });
  // ao focar um campo de formulário da página, o convite sai de cima sem impedir reabertura manual
  document.addEventListener('focusin', (e) => {
    if (!assist.hidden && !root.classList.contains('is-chat') && isFormField(e.target as Element | null)) {
      autoOpened = false;
      setOpen(false);
    }
  });

  // ---- conversa guiada do Assistente PRO (nunca abre sozinha)
  const start = root.querySelector<HTMLButtonElement>('[data-assist-start]')!;
  const startLabel = start.querySelector('span')!;
  let chat: Promise<ChatHandle> | null = null;
  start.addEventListener('click', async () => {
    chat ??= import('../assistente/chat').then((m) => m.createChat(copy.wa, (ended) => {
      startLabel.textContent = !ended && hasConversation() ? 'Continuar a conversa' : 'Iniciar conversa';
      setOpen(false);
      toggle.focus();
    }));
    try {
      const handle = await chat;
      autoOpened = false;
      session.set('closed'); // o convite automático não volta a aparecer
      setOpen(false);
      handle.open();
    } catch {
      chat = null; // falha ao baixar: o WhatsApp do convite continua disponível
      startLabel.textContent = 'Não abriu. Toque para tentar de novo';
    }
  });

  // ---- chat no site (o Kommo só é carregado a partir deste clique)
  const siteBtn = root.querySelector<HTMLButtonElement>('[data-assist-chat]');
  siteBtn?.addEventListener('click', () => {
    autoOpened = false;
    const status = root.querySelector<HTMLElement>('.fab__status')!;
    siteBtn.hidden = true;
    assist.querySelector<HTMLElement>('.fab__msg')!.hidden = true;
    root.querySelector<HTMLElement>('.fab__chat')!.hidden = false;
    root.classList.add('is-chat');
    session.set('shown');
    root.querySelector<HTMLElement>('.fab__frame')!.focus({ preventScroll: true });
    update();
    const css = getComputedStyle(root);
    const v = (name: string) => css.getPropertyValue(name).trim();
    startKommoChat('#gp-kommo-chat',
      { background: v('--fab-bg'), text: v('--fab-text'), muted: v('--fab-text-2'), surface: v('--fab-surface'), accent: v('--pro'), onAccent: '#0b0e0d' },
      () => { status.hidden = true; },
      () => { status.hidden = false; status.textContent = 'Não foi possível abrir o chat agora. Fale com a gente pelo WhatsApp.'; });
  });

  // outra camada aberta (menu, acessibilidade, cookies), seção #contato visível ou campo de formulário em foco: o convite automático espera
  const blocked = () =>
    document.querySelector('.hdr.is-menu') !== null ||
    document.querySelector('.a11y:not([hidden])') !== null ||
    document.querySelector('.consent:not([hidden])') !== null ||
    document.querySelector('dialog[open]') !== null ||
    contactVisible() ||
    isFormField(document.activeElement);

  if (!session.get()) {
    const tryShow = () => {
      if (session.get()) return;
      if (blocked() || document.hidden) { setTimeout(tryShow, 2500); return; }
      session.set('shown');
      autoOpened = true;
      setOpen(true); // sem roubar o foco: o visitante continua onde estava
      if (!reducedMotion()) root.classList.add('is-nudge');
    };
    setTimeout(tryShow, AUTO_DELAY);
  }

  // ---- voltar ao topo
  top.addEventListener('click', () => {
    const l = getLenis();
    if (l && !reducedMotion()) l.scrollTo(0, { duration: 1.4 });
    else scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    document.querySelector<HTMLElement>('.hdr__logo')?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
  });

  // ---- visibilidade do topo e respiro acima do rodapé (nunca cobre o footer nem empurra o convite para fora da tela)
  let ticking = false;
  function update() {
    ticking = false;
    if (autoOpened && !assist.hidden && !root.classList.contains('is-chat') && (contactVisible() || isFormField(document.activeElement))) {
      autoOpened = false;
      setOpen(false);
      return;
    }
    const show = scrollY > SHOW_AFTER;
    root.classList.toggle('has-top', show);
    top.tabIndex = show ? 0 : -1;
    top.setAttribute('aria-hidden', String(!show));
    const overlap = footer ? Math.max(0, innerHeight - footer.getBoundingClientRect().top) : 0;
    // rodapé ocupando boa parte da tela: os botões saem de cena (o rodapé da home já tem o próprio "Topo")
    const tucked = overlap > innerHeight * 0.45 && assist.hidden === true;
    root.classList.toggle('is-tucked', tucked);
    // com o chat aberto o painel é alto: não sobe junto com o rodapé; com o convite aberto, limita o deslocamento abaixo do header
    const chatting = root.classList.contains('is-chat') && !assist.hidden;
    const edge = parseFloat(getComputedStyle(root).getPropertyValue('--fab-edge')) || 24;
    const hdrH = hdr ? hdr.offsetHeight : 0;
    const maxLift = Math.max(0, innerHeight - edge - root.offsetHeight - hdrH - 16);
    const lift = tucked || chatting ? 0 : Math.min(overlap, maxLift);
    root.style.setProperty('--fab-lift', `${lift}px`);
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update, { passive: true });
  update();
}
