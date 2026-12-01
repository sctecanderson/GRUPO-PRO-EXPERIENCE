import snippet from '../content/kommo-snippet.html?raw';

/*
 * Chat oficial do Kommo dentro do painel do Assistente PRO (modo 'frame').
 * Usa só o que está documentado em https://developers.kommo.com/docs/api-crm-plugin:
 * window.crmPluginConfig (antes do código do botão) e crmPlugin('onChatReady' | 'onChatShow' | 'runChatShow').
 * Nada do Kommo é carregado antes de o visitante escolher "Conversar aqui no site".
 * Os <script> vêm sem alteração de src/content/kommo-snippet.html; sem eles a integração fica inativa.
 */

declare global {
  interface Window {
    crmPluginConfig?: Record<string, unknown>;
    crmPlugin?: (method: string, callback?: () => void) => void;
  }
}

const TIMEOUT = 15000;
const scripts = Array.from(new DOMParser().parseFromString(snippet, 'text/html').querySelectorAll('script'));

export const kommoAvailable = scripts.length > 0;

export interface KommoColors { background: string; text: string; muted: string; surface: string; accent: string; onAccent: string }

async function inject() {
  for (const original of scripts) {
    const s = document.createElement('script');
    for (const { name, value } of Array.from(original.attributes)) s.setAttribute(name, value);
    s.textContent = original.textContent;
    const wait = s.src && !original.hasAttribute('async');
    const done = new Promise<void>((ok, fail) => {
      s.onload = () => ok();
      s.onerror = () => fail(new Error('kommo'));
    });
    done.catch(() => { /* script assíncrono bloqueado: o tempo limite mostra a alternativa */ });
    document.body.appendChild(s);
    if (wait) await done;
  }
}

let started = false;

/** Carrega o chat uma única vez por página. onFail pode ser seguido de onReady se o Kommo responder depois. */
export function startKommoChat(containerSelector: string, c: KommoColors, onReady: () => void, onFail: () => void) {
  if (started || !kommoAvailable) return;
  started = true;

  window.crmPluginConfig = {
    hidden: true, // o único botão flutuante é o do site
    onlinechat: {
      mode: 'frame',
      container: containerSelector,
      locale: { extends: 'pt' },
      theme: {
        header: false, // o cabeçalho é o do Assistente PRO
        background: c.background,
        system_color: c.muted,
        message: { outgoing_background: c.accent, outgoing_color: c.onAccent, incoming_background: c.surface, incoming_color: c.text },
        compose: { button_background: c.accent },
      },
    },
  };

  let ready = false;
  const markReady = () => { if (!ready) { ready = true; clearTimeout(timer); onReady(); } };
  const timer = setTimeout(onFail, TIMEOUT);

  // a documentação não prevê fila de chamadas: os callbacks entram assim que crmPlugin existir
  const since = Date.now();
  const hook = () => {
    const api = window.crmPlugin;
    if (!api) { if (Date.now() - since < TIMEOUT * 2) setTimeout(hook, 100); return; }
    api('onChatReady', () => { api('runChatShow'); markReady(); });
    api('onChatShow', markReady);
  };

  inject().then(hook, () => { clearTimeout(timer); onFail(); });
}
