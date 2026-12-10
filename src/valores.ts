import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/inter/index.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/header.css';
import './styles/closing.css';
import './styles/consent.css';
import './styles/floating.css';
import './styles/theme.css';
import './styles/a11y.css';
import './styles/valores.css';

import { initSmoothScroll } from './lib/motion';
import { initHeader } from './components/header';
import { initA11y } from './components/a11y';
import { initConsent } from './lib/consent';
import { initFloating } from './components/floating';
import { initAnalytics } from './lib/analytics';
import { initAttribution } from './lib/attribution';
import { picture } from './lib/media';
import { site, waLink } from './content/site';
import { locationCardHtml } from './components/location-card';
import pricing from './content/pricing.json';
import { products } from './content/products';
import {
  INSTALLMENTS, backdrop, balcao, balcaoEconomia, blackout, reposicao, SIZE_IDS, fromPrice, conditions,
  brl, brlText, cardTotal, type Installment, type Offer, type BackdropModel,
} from './content/valores';

/*
 * Página comercial /valores/. Todo valor vem de src/content/valores.ts; o HTML só tem textos.
 * Pedido pelo WhatsApp com a opção escolhida (modelo, forma de pagamento e valor) e o mesmo
 * rastreamento de conversão da home (data-wa-static → lib/analytics.ts, só com consentimento).
 */

type Pay = 'avista' | Installment;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const MAX_W = 450; // largura do maior modelo: escala comum dos desenhos

// ---------- pedido pelo WhatsApp ----------
interface Order { intro: string; lines: string[]; /** identificador estável do produto na referência de rastreamento */ produto: string }
const payLines = (o: Offer, pay: Pay): string[] => {
  if (pay === 'avista') return ['Pagamento: à vista', `Valor: ${brlText(o.avista)}`];
  const p = o.parcelas[pay];
  const total = cardTotal(o, pay);
  if (p === null || total === null) return [`Pagamento: cartão em ${pay}x (condição a confirmar)`, `Valor à vista de referência: ${brlText(o.avista)}`];
  return [`Pagamento: cartão em ${pay}x de ${brlText(p)}`, `Valor total: ${brlText(total)}`];
};
const orderLink = (order: Order, o: Offer, pay: Pay) =>
  waLink([order.intro, '', ...order.lines, ...payLines(o, pay), '', 'Gostaria de confirmar as condições de entrega.'].join('\n'), { produto: order.produto });

// ---------- bloco de compra: preço à vista, forma de pagamento, total e pedido ----------
const buys = new Map<string, { offer: Offer; order: Order }>();

/** À vista = 1+1: metade no pedido e metade no despacho, mediante foto enviada após a produção */
const avistaEmDuas = (o: Offer) => {
  const pedido = Math.round(o.avista * 50) / 100;
  return { pedido, despacho: Math.round((o.avista - pedido) * 100) / 100 };
};

const payOut = (o: Offer, pay: Pay) => {
  if (pay === 'avista') {
    const { pedido, despacho } = avistaEmDuas(o);
    return `<b>À vista em 2 vezes (1+1)</b><span>50% no pedido (${brl(pedido)}) e 50% no despacho (${brl(despacho)}), mediante envio de foto após a produção.</span>`;
  }
  const p = o.parcelas[pay];
  const total = cardTotal(o, pay);
  if (p === null || total === null) return `<b>${pay}x no cartão</b><span>Condição confirmada pelo atendimento</span>`;
  return `<b>${pay}x no cartão</b><span class="vl-pay__inst">${brl(p)} por parcela</span><span class="vl-pay__total">Total: ${brl(total)}</span>`;
};

function buyBlock(key: string, offer: Offer, order: Order, cta = 'Pedir pelo WhatsApp', initial: Pay = 10) {
  buys.set(key, { offer, order });
  const opts: { v: Pay; label: string }[] = [{ v: 'avista', label: 'À vista' }, ...INSTALLMENTS.map((n) => ({ v: n as Pay, label: `${n}x` }))];
  return `<div class="vl-buy" data-buy="${key}">
    <p class="vl-price"><span class="vl-price__label">À vista</span><b class="vl-price__value">${brl(offer.avista)}</b></p>
    <fieldset class="vl-pay">
      <legend class="sr">Forma de pagamento</legend>
      <span class="vl-seg">${opts.map((o) => `<label><input type="radio" name="pay-${key}" value="${o.v}"${o.v === initial ? ' checked' : ''}><span>${o.label}</span></label>`).join('')}</span>
    </fieldset>
    <p class="vl-pay__out" data-out aria-live="polite">${payOut(offer, initial)}</p>
    <a class="btn btn--accent vl-buy__cta" href="${orderLink(order, offer, initial)}" data-wa-static target="_blank" rel="noopener">${cta}</a>
  </div>`;
}

document.addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement;
  const box = input.closest<HTMLElement>('[data-buy]');
  if (!box || input.type !== 'radio') return;
  const b = buys.get(box.dataset.buy!)!;
  const pay: Pay = input.value === 'avista' ? 'avista' : (Number(input.value) as Installment);
  const out = box.querySelector<HTMLElement>('[data-out]')!;
  out.innerHTML = payOut(b.offer, pay);
  out.classList.remove('is-new'); void out.offsetWidth; out.classList.add('is-new'); // confirma a troca de valor
  box.querySelector<HTMLAnchorElement>('.vl-buy__cta')!.href = orderLink(b.order, b.offer, pay);
});

// ---------- desenho em escala do Backdrop (frente, laterais e pessoa de 1,70 m) ----------
function drawing(m: BackdropModel) {
  const W = 500, G = 236, H = m.height; // viewBox em cm (1 unidade = 1 cm)
  const x = (W - m.width) / 2, y = G - H;
  const side = m.sidesWidth ? (m.sidesWidth - m.width) / 2 : 0;
  const cols = Math.round(m.width / 75);
  const grid = [
    ...Array.from({ length: cols - 1 }, (_, i) => `<line x1="${x + ((i + 1) * m.width) / cols}" y1="${y}" x2="${x + ((i + 1) * m.width) / cols}" y2="${G}"/>`),
    `<line x1="${x}" y1="${y + H / 3}" x2="${x + m.width}" y2="${y + H / 3}"/>`,
    `<line x1="${x}" y1="${y + (2 * H) / 3}" x2="${x + m.width}" y2="${y + (2 * H) / 3}"/>`,
  ].join('');
  const sides = side
    ? `<path class="d-side" d="M${x} ${y} L${x - side} ${y + 10} L${x - side} ${G} L${x} ${G} Z"/><path class="d-side" d="M${x + m.width} ${y} L${x + m.width + side} ${y + 10} L${x + m.width + side} ${G} L${x + m.width} ${G} Z"/>`
    : '';
  const hx = x + Math.min(46, m.width * 0.3); // pessoa à frente, perto da borda esquerda
  const person = `<g class="d-person"><circle cx="${hx}" cy="${G - 158}" r="11"/><path d="M${hx - 20} ${G - 140} Q${hx} ${G - 147} ${hx + 20} ${G - 140} L${hx + 22} ${G - 84} L${hx + 12} ${G - 84} L${hx + 10} ${G} L${hx + 2} ${G} L${hx} ${G - 70} L${hx - 2} ${G} L${hx - 10} ${G} L${hx - 12} ${G - 84} L${hx - 22} ${G - 84} Z"/></g>`;
  return `<svg class="vl-draw" viewBox="0 0 ${W} 244" role="img" aria-label="${m.name}: ${m.width} por ${m.height} centímetros, ao lado de uma pessoa de 1,70 metro">
    <line class="d-floor" x1="0" y1="${G}" x2="${W}" y2="${G}"/>
    ${sides}
    <rect class="d-panel" x="${x}" y="${y}" width="${m.width}" height="${H}"/>
    <g class="d-grid">${grid}</g>
    ${person}
  </svg>`;
}

// ---------- abertura ----------
function renderHero() {
  const rows = [
    { href: '#backdrop', name: 'Backdrop PRO', note: '5 tamanhos, de 150 a 450 cm', price: fromPrice.backdrop },
    { href: '#balcao', name: 'Balcão PRO', note: 'Avulso ou no combo com o Backdrop', price: fromPrice.balcao },
    { href: '#blackout', name: 'Blackout', note: 'Complemento interno', price: fromPrice.blackout },
    { href: '#reposicao', name: 'Reposição de tecido', note: 'Para quem já tem a estrutura', price: fromPrice.reposicao },
  ];
  $('[data-index]').innerHTML = rows
    .map((r) => `<li><a href="${r.href}"><span class="vl-index__name">${r.name}<small>${r.note}</small></span><span class="vl-index__price"><small>a partir de</small>${brl(r.price)}</span></a></li>`)
    .join('');
  // composição única (PNG transparente): Backdrop PRO, Balcão PRO, estrutura aberta e fechada, tecido e bolsa
  $('[data-hero-media]').innerHTML = picture({
    name: 'kit-backdrop-pro', widths: [800, 1318], sizes: '(max-width: 899px) 100vw, 54vw', eager: true, width: 1318, height: 855,
    alt: 'Backdrop PRO e Balcão PRO montados, estrutura pantográfica aberta e fechada, tecido Oxford dobrado e bolsa de transporte',
    className: 'vl-kit',
  });
}

// ---------- Backdrop PRO ----------
function renderModels() {
  $('[data-models]').innerHTML = backdrop
    .map((m) => {
      const order: Order = {
        intro: `Olá! Vi o Backdrop ${m.name} no site do Grupo PRO e gostaria de fechar meu pedido.`,
        lines: [`Modelo: ${m.name}`, `Medidas: ${m.width} × ${m.height} cm`],
        produto: `backdrop-${m.id}`,
      };
      return `<li class="vl-model${m.featured ? ' is-featured' : ''}" style="--w:${m.width / MAX_W}">
        <article aria-labelledby="m-${m.id}">
          <header class="vl-model__head">
            <h3 id="m-${m.id}">${m.name}</h3>
            ${m.featured ? `<p class="vl-badge">${m.featured}</p>` : ''}
          </header>
          <figure class="vl-model__draw">${drawing(m)}</figure>
          <dl class="vl-model__dims">
            <div><dt>Frente</dt><dd>${m.width} × ${m.height} cm</dd></div>
            <div><dt>Com laterais</dt><dd${m.sidesWidth ? '' : ' class="is-pending"'}>${m.sidesWidth ? `${m.sidesWidth} × ${m.height} cm` : 'A confirmar'}</dd></div>
          </dl>
          <p class="vl-model__use">${m.use}</p>
          ${buyBlock(`bd-${m.id}`, m.offer, order)}
        </article>
      </li>`;
    })
    .join('');
}

// ---------- Balcão PRO ----------
function renderBalcao() {
  const p = products.find((x) => x.id === 'balcao')!;
  const combo = pricing.lines.find((l) => l.id === 'combo') as { specs?: string[][] } | undefined;
  $('[data-balcao-media]').innerHTML =
    `<span class="vl-photo vl-photo--main">${picture({ name: p.img, widths: [480, 960], sizes: '(max-width: 899px) 90vw, 44vw', alt: 'Balcão PRO personalizado com tampo em MDF preto', width: 960, height: 960 })}</span>` +
    (p.hover ? `<span class="vl-photo vl-photo--inset">${picture({ name: p.hover.img, widths: [480], sizes: '(max-width: 899px) 40vw, 16vw', alt: p.hover.alt, width: 480, height: 480 })}</span>` : '');
  const specs: string[][] = [['Material', p.text.replace(/\.$/, '')], ...(combo?.specs ?? []).map(([k, v]) => [k.replace(' do balcão', '').replace('Balcão ', ''), v])];
  $('[data-balcao-specs]').innerHTML = specs.map(([k, v]) => `<div><dt>${k[0].toUpperCase()}${k.slice(1)}</dt><dd>${v}</dd></div>`).join('');
  const intro = 'Olá! Vi o Balcão PRO no site do Grupo PRO e gostaria de fechar meu pedido.';
  $('[data-balcao-offers]').innerHTML = `
    <article class="vl-offer" aria-labelledby="of-avulso">
      <header><h3 id="of-avulso">Venda avulsa</h3><p>Só o Balcão PRO personalizado.</p></header>
      ${buyBlock('bc-avulso', balcao.avulso, { intro, lines: ['Opção: venda avulsa'], produto: 'balcao-avulso' })}
    </article>
    <article class="vl-offer vl-offer--combo" aria-labelledby="of-combo">
      <p class="vl-badge">COMBO EXCLUSIVO</p>
      <header><h3 id="of-combo">Combo com Backdrop PRO</h3><p>Valor do balcão na compra junto com um Backdrop PRO.</p>
        <p class="vl-save">Economize ${brl(balcaoEconomia)} à vista</p></header>
      ${buyBlock('bc-combo', balcao.combo, { intro, lines: ['Opção: combo com Backdrop PRO (informar o modelo do Backdrop)'], produto: 'balcao-combo' })}
    </article>`;
}

// ---------- Blackout e reposição: um card por tamanho, comparáveis lado a lado ----------
function renderTiles(kind: 'blackout' | 'reposicao') {
  const table = kind === 'blackout' ? blackout : reposicao;
  const name = kind === 'blackout' ? 'Blackout para Backdrop PRO' : 'Reposição de tecido Oxford';
  $(`[data-tiles="${kind}"]`).innerHTML = SIZE_IDS.map((id) => {
    const o = table[id];
    const m = backdrop.find((b) => b.id === id)!;
    const p10 = o.parcelas[10];
    const t10 = cardTotal(o, 10);
    const lines = [`Modelo: PRO ${id} (${m.width} × ${m.height} cm)`, `Valor à vista: ${brlText(o.avista)}`];
    if (p10 !== null && t10 !== null) lines.push(`Ou cartão em 10x de ${brlText(p10)} (total ${brlText(t10)})`);
    if (kind === 'reposicao') lines.push('Já tenho a estrutura Backdrop PRO.');
    const href = waLink([`Olá! Vi a ${name.toLowerCase().startsWith('reposi') ? 'reposição de tecido Oxford' : 'opção de Blackout'} no site do Grupo PRO e gostaria de fazer o pedido.`, '', ...lines, '', 'Gostaria de confirmar as condições de entrega.'].join('\n'), { produto: `${kind}-${id}` });
    return `<li class="vl-tile" style="--w:${m.width / MAX_W}">
      <span class="vl-tile__name">PRO ${id}</span>
      <span class="vl-tile__bar" aria-hidden="true"><i></i></span>
      <span class="vl-tile__dims">${m.width} × ${m.height} cm</span>
      <b class="vl-tile__price">${brl(o.avista)}<small>à vista</small></b>
      ${p10 !== null && t10 !== null ? `<span class="vl-tile__inst">ou 10x de ${brl(p10)}<small>Total no cartão ${brl(t10)}</small></span>` : ''}
      <a class="vl-tile__cta" href="${href}" data-wa-static target="_blank" rel="noopener">Pedir<span class="sr"> ${name} PRO ${id}</span></a>
    </li>`;
  }).join('');
}

// ---------- fotos, condições, demonstração do Blackout e rodapé ----------
function renderRest() {
  document.querySelectorAll<HTMLElement>('[data-photo]').forEach((f) => {
    const name = f.dataset.photo!;
    const widths = name === 'detail-estrutura' ? [500, 1000] : [400, 800];
    f.innerHTML = picture({ name, widths, sizes: '(max-width: 899px) 50vw, 24vw', alt: f.dataset.alt ?? '' });
  });
  const tecido = products.find((x) => x.id === 'tecido')!;
  $('[data-refill-media]').innerHTML =
    `<span class="vl-photo">${picture({ name: tecido.img, widths: [480, 960], sizes: '(max-width: 899px) 45vw, 22vw', alt: 'Tecido Oxford personalizado dobrado', width: 960, height: 960 })}</span>` +
    (tecido.hover ? `<span class="vl-photo">${picture({ name: tecido.hover.img, widths: [480, 960], sizes: '(max-width: 899px) 45vw, 22vw', alt: tecido.hover.alt, width: 960, height: 960 })}</span>` : '');
  $('[data-terms]').innerHTML = conditions.map((c) => `<div><dt>${c.title}</dt><dd>${c.text}</dd></div>`).join('');

  const light = $('[data-light]');
  light.classList.add('is-on');
  light.addEventListener('change', (e) => light.classList.toggle('is-on', (e.target as HTMLInputElement).value === 'on'));

  $('[data-ftr-contact]').innerHTML = `
    <li><a href="/#contato">Formulário de contato</a></li>
    <li><a href="${waLink()}" target="_blank" rel="noopener" data-wa-static>WhatsApp ${site.whatsappLabel}</a></li>
    <li><a href="mailto:${site.email}">${site.email}</a></li>
    <li><a href="${site.instagram}" target="_blank" rel="noopener">Instagram</a></li>
    <li class="ftr__addr">${site.address}</li>`;
  const mapSlot = document.querySelector<HTMLElement>('[data-ftr-map]');
  if (mapSlot) mapSlot.innerHTML = locationCardHtml();
  $('[data-ftr-legal]').textContent = `© ${new Date().getFullYear()} Grupo PRO Comunicação. Proprint Serviços de Comunicação Visual Ltda. · CNPJ 65.977.151/0001-40.`;
}

initAttribution();
initSmoothScroll();
initHeader();
initA11y();
renderHero();
renderModels();
renderBalcao();
renderTiles('blackout');
renderTiles('reposicao');
renderRest();
initConsent();
initFloating();
initAnalytics();
