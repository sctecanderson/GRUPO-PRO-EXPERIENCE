import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/inter/index.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/valores.css';
import './styles/rodrigo.css';

import pricing from './content/pricing.json';
import {
  INSTALLMENTS, backdrop, balcao, balcaoEconomia, conditions, brl, brlText, cardTotal,
  type Installment, type Offer,
} from './content/valores';

/*
 * Páginas /rodrigo/ e /nikolas/: valores para quem já está em atendimento. Todo preço vem de src/content/valores.ts.
 *
 * NÃO importar content/site.ts, lib/attribution, lib/analytics, lib/consent ou components/floating:
 * a mensagem não pode levar a linha "Ref:" (regravaria a origem do lead), o clique não conta como
 * conversão nova e não há chat paralelo.
 *
 * Toda mensagem precisa citar "Backdrop PRO" ou "Balcão PRO": é o que identifica o assunto no
 * atendimento. Evitar palavras de outros assuntos nas mensagens.
 */
/** a mesma página atende outro vendedor: o nome vem do <body data-nome> (ver nikolas/index.html) */
const NOME = document.body.dataset.nome ?? 'Rodrigo';
const WHATSAPP = '5547992911559'; // número da empresa: a conversa continua onde já está
const link = (lines: string[]) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(lines.join('\n'))}`;

type Pay = 'avista' | Installment;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;

/** um item da escolha: o combo tem dois, cada um com a própria tabela de parcelamento */
interface Item { label: string; offer: Offer }
interface Choice { title: string; items: Item[] }

const avistaTotal = (c: Choice) => c.items.reduce((s, i) => s + i.offer.avista, 0);

/** "10x de R$ X (total R$ Y)"; null = condição não informada pela empresa */
const installment = (o: Offer, n: Installment, fmt: (v: number) => string) => {
  const p = o.parcelas[n];
  const total = cardTotal(o, n);
  return p === null || total === null ? null : `${n}x de ${fmt(p)} (total ${fmt(total)})`;
};

function payOut(c: Choice, pay: Pay) {
  if (pay === 'avista') {
    const pedido = Math.round(avistaTotal(c) * 50) / 100;
    const despacho = Math.round((avistaTotal(c) - pedido) * 100) / 100;
    return `<b>À vista em 2 vezes (1+1)</b><span>50% no pedido (${brl(pedido)}) e 50% no despacho (${brl(despacho)}), mediante envio de foto após a produção.</span>`;
  }
  const rows = c.items.map((i) => {
    const text = installment(i.offer, pay, brl) ?? 'condição confirmada pelo atendimento';
    return `<span class="vl-pay__inst">${c.items.length > 1 ? `<small>${i.label}</small> ` : ''}${text}</span>`;
  });
  return `<b>${pay}x no cartão</b>${rows.join('')}`;
}

function message(c: Choice, pay: Pay) {
  const payment = pay === 'avista'
    ? ['Pagamento: à vista', `Valor: ${brlText(avistaTotal(c))}`]
    : [`Pagamento: cartão em ${pay}x`, ...c.items.map((i) => `${i.label}: ${installment(i.offer, pay, brlText) ?? 'condição a confirmar'}`)];
  return [`Olá, ${NOME}! Vi os valores e quero continuar nosso atendimento.`, '', `Escolhi: ${c.title}`, ...payment];
}

const choices = new Map<string, Choice>();

function buyBlock(key: string, choice: Choice, initial: Pay = 10) {
  choices.set(key, choice);
  const opts: { v: Pay; label: string }[] = [{ v: 'avista', label: 'À vista' }, ...INSTALLMENTS.map((n) => ({ v: n as Pay, label: `${n}x` }))];
  return `<div class="vl-buy" data-buy="${key}">
    <p class="vl-price"><span class="vl-price__label">À vista</span><b class="vl-price__value">${brl(avistaTotal(choice))}</b></p>
    <fieldset class="vl-pay">
      <legend class="sr">Forma de pagamento: ${choice.title}</legend>
      <span class="vl-seg">${opts.map((o) => `<label><input type="radio" name="pay-${key}" value="${o.v}"${o.v === initial ? ' checked' : ''}><span>${o.label}</span></label>`).join('')}</span>
    </fieldset>
    <p class="vl-pay__out" data-out aria-live="polite">${payOut(choice, initial)}</p>
    <a class="btn btn--accent vl-buy__cta" data-rodrigo href="${link(message(choice, initial))}" target="_blank" rel="noopener">Quero este<span class="sr">: ${choice.title}</span></a>
  </div>`;
}

document.addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement;
  const box = input.closest<HTMLElement>('[data-buy]');
  if (!box || input.type !== 'radio') return;
  const choice = choices.get(box.dataset.buy!)!;
  const pay: Pay = input.value === 'avista' ? 'avista' : (Number(input.value) as Installment);
  box.querySelector<HTMLElement>('[data-out]')!.innerHTML = payOut(choice, pay);
  box.querySelector<HTMLAnchorElement>('.vl-buy__cta')!.href = link(message(choice, pay));
  if (box.dataset.buy === 'monte') { // a forma de pagamento acompanha o botão fixo, sem redesenhar (mantém o foco)
    payment = pay;
    chose = true;
    $<HTMLAnchorElement>('[data-rodrigo-main]').href = link(message(choice, pay));
    $('[data-cta]').textContent = current().cta;
  }
});

/** medidas do balcão, da mesma tabela usada no resto do site */
const counterSpecs = (pricing.lines.find((l) => l.id === 'combo') as { specs: string[][] }).specs
  .map(([k, v]) => `${k}: ${v}`)
  .join('. ');

// ---------- monte o seu espaço: um configurador no lugar de uma lista de combos ----------
type Pacote = 'combo' | 'backdrop' | 'balcao';
let size = '300';
let pack: Pacote = 'combo';
let payment: Pay = 10;
/** o botão fixo só leva uma escolha depois que o cliente tocar no configurador */
let chose = false;

const meters = (cm: number) => String(cm / 100).replace('.', ',');
$('[data-tamanhos]').innerHTML = backdrop
  .map((m) => `<button type="button" data-tam="${m.id}" aria-label="${m.width} centímetros">${meters(m.width)} m</button>`)
  .join('');

function current() {
  const m = backdrop.find((b) => b.id === size)!;
  const panel: Item = { label: `Backdrop ${m.name}`, offer: m.offer };
  const panelInfo = `${m.use}${m.sidesWidth ? ` Com as laterais: ${m.sidesWidth} × ${m.height} cm.` : ''}`;
  return {
    combo: {
      choice: { title: `Combo Backdrop ${m.name} + Balcão PRO`, items: [panel, { label: 'Balcão PRO', offer: balcao.combo }] },
      detail: `à vista: Backdrop ${brl(m.offer.avista)} + Balcão ${brl(balcao.combo.avista)}`,
      cta: `Quero o combo de ${meters(m.width)} m`,
      info: panelInfo,
      size: `${m.width} × ${m.height} cm`,
      sub: 'Toque na largura e veja o tamanho real ao lado de uma pessoa de 1,70 m.',
    },
    backdrop: {
      choice: { title: `Backdrop ${m.name} (${m.width} × ${m.height} cm)`, items: [panel] },
      detail: 'à vista',
      cta: `Quero o Backdrop de ${meters(m.width)} m`,
      info: panelInfo,
      size: `Backdrop ${m.width} × ${m.height} cm`,
      sub: 'Estrutura de alumínio, tecido com a sua arte e bolsa de transporte inclusa.',
    },
    balcao: {
      choice: { title: 'Balcão PRO avulso', items: [{ label: 'Balcão PRO', offer: balcao.avulso }] },
      detail: 'à vista',
      cta: 'Quero o Balcão PRO',
      info: `${counterSpecs}.`,
      size: 'Balcão 79 × 42 × 100 cm',
      sub: 'Balcão portátil dobrável, com tampo em MDF preto e a sua arte impressa.',
    },
  }[pack];
}

function paint() {
  const c = current();
  const width = backdrop.find((b) => b.id === size)!.width;
  document.querySelectorAll<HTMLElement>('[data-tam]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tam === size)));
  document.querySelectorAll<HTMLElement>('[data-pacote]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pacote === pack)));
  $('[data-painel]').style.width = `${(width / 520) * 100}%`; // a cena representa 520 cm de largura
  $('[data-cena]').classList.toggle('so-backdrop', pack === 'backdrop');
  $('[data-cena]').classList.toggle('so-balcao', pack === 'balcao');
  $('[data-largura]').hidden = pack === 'balcao';
  $('[data-medida]').textContent = c.size;
  $('[data-sub]').textContent = c.sub;
  $('[data-escolha]').innerHTML =
    buyBlock('monte', c.choice, payment) +
    (pack === 'combo' ? `<p class="economia">Você economiza ${brl(balcaoEconomia)} no balcão</p><p class="detalhe-preco">${c.detail}</p>` : '') +
    `<p class="detalhe-preco">${c.info}</p>`;
  if (chose) {
    $('[data-cta]').textContent = c.cta;
    $<HTMLAnchorElement>('[data-rodrigo-main]').href = link(message(c.choice, payment));
  }
}

$('#combos').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
  if (!b) return;
  if (b.dataset.tam) size = b.dataset.tam;
  if (b.dataset.pacote) pack = b.dataset.pacote as Pacote;
  chose = true;
  paint();
});

paint();

// ---------- condições (reposição de tecido não é oferecida aqui) ----------
$('[data-terms]').innerHTML = conditions
  .filter((c) => c.title !== 'Reposição e adicionais')
  .map((c) => `<div><dt>${c.title}</dt><dd>${c.text}</dd></div>`)
  .join('');
