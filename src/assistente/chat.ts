/*
 * Assistente PRO — janela de conversa. Carregada só quando o visitante clica (import dinâmico em components/floating.ts).
 * Roda inteira no navegador: sem backend, sem IA, sem envio automático. O WhatsApp abre com o texto pronto e
 * o visitante confirma o envio. A referência de origem (Ref:/P=) é a mesma dos demais botões (content/site.ts).
 * Privacidade: o que é digitado (cidade e nome) não é gravado e não fica no endereço do link da página, que as
 * ferramentas de medição podem ler; entra na mensagem só no momento do toque. A janela é mascarada no Clarity.
 */
import '../styles/assistente.css';
import { mascotHead } from './mascote';
import mascotMsg from './mascote/mascote-avatar-mensagem-estatico.svg?url';
import { waLink } from '../content/site';
import { picture } from '../lib/media';
import {
  FREE_MAX, FREE_TEXT, answerLabel, answered,cleanText, directMessage, isOther, nextStep, note, options, productId, question,
  restore, serialize, summary, summaryMessage, termsShown, withoutTyped, type Answers, type StepId,
} from './fluxo';

const KEY = 'gp-assist-chat';
const GREETING = 'Olá! 👋 Sou o Assistente PRO, o assistente virtual do Grupo PRO. Vou fazer algumas perguntas rápidas e preparar um resumo para a nossa equipe.';
const OTHER = 'Por enquanto eu ajudo com Backdrop PRO e Balcão PRO. Para outros produtos e serviços, fale direto com a nossa equipe pelo botão abaixo.';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  back: icon('M19 12H5M11 6l-6 6 6 6'),
  close: icon('M7 7l10 10M17 7L7 17'),
};
/** expressões do mascote do cabeçalho (único elemento animado; estilos em mascote/mascote-avatar-estados.css) */
type Mood = 'idle' | 'typing' | 'thinking' | 'summary' | 'responding' | 'confirm';
/** duração em ms de cada expressão passageira; ao fim, volta ao repouso. A conversa não espera por elas. */
const HOLD = { typing: 1600, thinking: 450, summary: 1300, responding: 900, confirm: 1500 };
const PHOTO: Record<string, { name: string; alt: string }> = {
  backdrop: { name: 'store-backdrop', alt: 'Backdrop PRO' },
  balcao: { name: 'store-balcao', alt: 'Balcão PRO' },
};

const store = {
  load: () => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); } catch { return null; } },
  save: (v: unknown) => { try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch { /* navegação privada: vale só nesta página */ } },
  clear: () => { try { sessionStorage.removeItem(KEY); } catch { /* sem storage */ } },
};

export interface ChatHandle { open(): void }

/** genericWa: mensagem de WhatsApp da página, usada enquanto nenhum produto foi escolhido */
export function createChat(genericWa: string, onClose: (ended: boolean) => void): ChatHandle {
  let { history, answers }: { history: StepId[]; answers: Answers } = restore(store.load());

  const root = document.createElement('section');
  root.className = 'pro-chat';
  root.id = 'assistente-chat';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-labelledby', 'pro-chat-title');
  root.setAttribute('data-clarity-mask', 'True');
  root.innerHTML = `
    <header class="pro-chat__head">
      <span class="pro-chat__avatar" aria-hidden="true">${mascotHead('chat')}</span>
      <span><b id="pro-chat-title">Assistente PRO</b><small>Assistente virtual do Grupo PRO</small></span>
      <button type="button" class="pro-chat__icon" data-chat="close" aria-label="Fechar a janela (a conversa fica guardada nesta aba)">${ICON.close}</button>
    </header>
    <div class="pro-chat__tools">
      <button type="button" data-chat="back">${ICON.back}<span>Voltar</span></button>
      <button type="button" data-chat="restart">Recomeçar</button>
      <button type="button" data-chat="end">Encerrar conversa</button>
    </div>
    <div class="pro-chat__log" data-lenis-prevent></div>
    <p class="sr" role="status" data-chat-status></p>
    <footer class="pro-chat__foot">
      <a class="pro-chat__direct" target="_blank" rel="noopener" data-wa-static data-chat-direct>Falar direto no WhatsApp</a>
    </footer>`;
  document.body.appendChild(root);

  const log = root.querySelector<HTMLElement>('.pro-chat__log')!;
  const status = root.querySelector<HTMLElement>('[data-chat-status]')!;
  const direct = root.querySelector<HTMLAnchorElement>('[data-chat-direct]')!;
  const back = root.querySelector<HTMLButtonElement>('[data-chat="back"]')!;
  const restart = root.querySelector<HTMLButtonElement>('[data-chat="restart"]')!;
  const phone = matchMedia('(max-width: 767px)');

  const face = root.querySelector<SVGElement>('.pro-chat__avatar .gp-bot-avatar')!;
  let moodTimer = 0;
  /** mostra as expressões em sequência e volta ao repouso */
  function mood(...[next, ...rest]: Exclude<Mood, 'idle'>[]) {
    clearTimeout(moodTimer);
    const state: Mood = next ?? 'idle';
    if (face.dataset.state !== state) face.dataset.state = state;
    if (next) moodTimer = window.setTimeout(() => mood(...rest), HOLD[next]);
  }

  const bot = (html: string, cls = '') => `<div class="pro-row"><img class="pro-row__avatar" src="${mascotMsg}" alt="" width="28" height="28"><div class="pro-msg pro-msg--bot ${cls}">${html}</div></div>`;
  const user = (text: string) => `<div class="pro-msg pro-msg--user"><span class="sr">Você: </span>${esc(text)}</div>`;

  function stepHtml(id: StepId) {
    if (FREE_TEXT.includes(id)) {
      const label = id === 'cidade' ? 'Cidade e estado' : 'Nome';
      return `<form class="pro-chat__form" data-step="${id}" novalidate>
        <label class="sr" for="pro-${id}">${label}</label>
        <input id="pro-${id}" name="v" maxlength="${FREE_MAX}" placeholder="${label}" autocomplete="${id === 'nome' ? 'given-name' : 'address-level2'}" enterkeyhint="send">
        <button type="submit" class="pro-chat__send">Enviar</button>
        <button type="button" class="pro-chat__skip" data-skip>Pular</button>
      </form>`;
    }
    return `<div class="pro-chat__options" data-step="${id}" role="group" aria-label="Opções">${options(id, answers).map((o) => `
      <button type="button" class="pro-opt${o.badge ? ' is-suggested' : ''}" data-value="${esc(o.v)}">
        ${id === 'produto' && PHOTO[o.v] ? `<span class="pro-opt__img">${picture({ name: PHOTO[o.v].name, widths: [480], sizes: '56px', alt: '', width: 480, height: 480 })}</span>` : ''}
        <span class="pro-opt__text"><b>${esc(o.label)}</b>${o.detail ? `<small>${esc(o.detail)}</small>` : ''}</span>
        ${o.badge ? `<em>${esc(o.badge)}</em>` : ''}
      </button>`).join('')}</div>`;
  }

  const sendLink = (a: Answers) => waLink(summaryMessage(a), { produto: productId(a) });

  function summaryHtml() {
    return `<div class="pro-chat__summary">
      <dl>${summary(answers).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      ${answers.produto === 'backdrop' ? '<button type="button" class="pro-chat__skip" data-edit="modelo">Trocar o modelo</button>' : ''}
      <details><summary>Condições publicadas</summary>${termsShown.map((c) => `<p><b>${esc(c.title)}.</b> ${esc(c.text)}</p>`).join('')}</details>
      <a class="pro-chat__go" href="${sendLink(withoutTyped(answers))}" target="_blank" rel="noopener" data-wa-static data-chat-send>Continuar no WhatsApp com o resumo</a>
      <p class="pro-chat__hint">O WhatsApp abre com a mensagem pronta. Nada é enviado até você confirmar o envio.</p>
    </div>`;
  }

  function render(focus = true) {
    const current = nextStep(answers);
    let html = bot(esc(GREETING));
    const seen: Answers = {};
    for (const id of history) {
      html += bot(esc(question(id, seen)));
      seen[id] = answers[id];
      html += user(answerLabel(id, answers));
      const n = note(id, answers);
      if (n) html += bot(esc(n), 'pro-msg--note');
    }
    let tail: string;
    let spoken: string;
    if (isOther(answers)) { spoken = OTHER; tail = bot(esc(OTHER)); }
    else if (current) { spoken = question(current, answers); tail = bot(esc(spoken)) + stepHtml(current); }
    else { spoken = 'Pronto! Confira o resumo e continue no WhatsApp.'; tail = bot(esc(spoken)) + summaryHtml(); }
    log.innerHTML = `${html}<div class="pro-chat__now" tabindex="-1">${tail}</div>`;
    status.textContent = spoken;
    back.disabled = history.length === 0;
    restart.disabled = history.length === 0;
    const id = productId(answers);
    direct.href = id ? waLink(directMessage(answers), { produto: id }) : waLink(genericWa);

    if (!root.hidden) {
      const now = log.querySelector<HTMLElement>('.pro-chat__now')!;
      log.scrollTop = history.length ? now.offsetTop - 56 : 0; // a pergunta atual no alto, com um pouco da anterior
      if (focus) now.focus({ preventScroll: true });
    }
  }

  const persist = () => store.save(serialize(history, answers));

  function reply(id: StepId, value: string) {
    answers = { ...answers, [id]: value };
    history = answered(answers);
    persist();
    render();
    if (!isOther(answers) && !nextStep(answers)) mood('summary');
    else mood('thinking', 'responding');
  }
  /** desfaz uma resposta (a última, ou a indicada): a conversa volta a perguntar só o que ficou sem resposta */
  function undo(id: StepId | undefined = history[history.length - 1]) {
    if (!id) return;
    history = history.filter((x) => x !== id);
    delete answers[id];
    persist();
    render();
    mood('responding');
  }
  function reset() { history = []; answers = {}; store.clear(); }

  function close(ended: boolean) {
    mood();
    root.hidden = true;
    document.body.classList.remove('has-pro-chat');
    onClose(ended);
  }

  // com algo digitado, a mensagem completa é montada só no toque (o href da página fica sem cidade e nome)
  root.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('[data-chat-send]')) return;
    mood('confirm'); // o WhatsApp foi acionado; o site não sabe se a mensagem foi enviada
    if (!FREE_TEXT.some((id) => answers[id])) return;
    e.preventDefault();
    window.open(sendLink(answers), '_blank', 'noopener');
  });

  root.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!el) return;
    const action = el.dataset.chat;
    if (action === 'close') close(false);
    else if (action === 'back') undo();
    else if (action === 'restart') { reset(); render(); mood('responding'); }
    else if (action === 'end') { reset(); render(false); close(true); }
    else if (el.dataset.edit) undo(el.dataset.edit as StepId);
    else if (el.hasAttribute('data-skip')) reply(el.closest<HTMLElement>('[data-step]')!.dataset.step as StepId, '');
    else if (el.dataset.value !== undefined) reply(el.closest<HTMLElement>('[data-step]')!.dataset.step as StepId, el.dataset.value);
  });
  root.addEventListener('input', (e) => {
    if ((e.target as HTMLInputElement).value.trim()) mood('typing');
    else mood();
  });
  root.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    reply(form.dataset.step as StepId, cleanText(form.querySelector('input')!.value));
  });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { close(false); return; }
    if (e.key !== 'Tab' || !phone.matches) return; // no celular a janela ocupa a tela: o foco fica nela
    const items = [...root.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input, summary')].filter((x) => x.offsetParent);
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  return {
    open() {
      root.hidden = false;
      root.setAttribute('aria-modal', String(phone.matches));
      document.body.classList.add('has-pro-chat');
      render();
    },
  };
}
