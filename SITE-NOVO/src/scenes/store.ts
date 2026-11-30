import pricing from '../content/pricing.json';
import { products } from '../content/products';
import { picture } from '../lib/media';
import { waLink } from '../content/site';

/*
 * Store (vitrine) + tabela comercial.
 * Toda informação comercial vem de src/content/pricing.json: preços só aparecem com published = true
 * e um número em prices[tamanho]. Sem preço → "Valor sob consulta" e orçamento pelo WhatsApp.
 */

type Line = (typeof pricing.lines)[number];
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function initStore() {
  // ---- vitrine
  const grid = document.querySelector<HTMLElement>('[data-products]')!;
  grid.innerHTML = products
    .map((p, i) => {
      const main = picture({ name: p.img, widths: [600, 1200], sizes: i === 0 ? '(max-width: 767px) 92vw, 46vw' : '(max-width: 767px) 92vw, 23vw', alt: p.name, className: 'product__img' });
      const alt = p.hover ? `<span class="product__alt">${picture({ name: p.hover.img, widths: p.hover.widths, sizes: '(max-width: 767px) 92vw, 30vw', alt: p.hover.alt })}</span>` : '';
      const more = p.anchor ? `<a class="product__link" href="${p.anchor}">Ver tamanhos</a>` : '';
      return `<li class="product ${i === 0 ? 'product--lead' : ''} ${p.hover ? 'has-alt' : ''}">
        <div class="product__media">${main}${alt}</div>
        <div class="product__body">
          <h3>${p.name}</h3>
          <p>${p.text}</p>
          <ul class="product__specs">${p.specs.map((s) => `<li>${s}</li>`).join('')}</ul>
          <div class="product__actions">
            <a class="btn btn--dark" href="${waLink(`Olá! Vim pelo site e tenho interesse no produto ${p.name}.`)}" data-wa-static target="_blank" rel="noopener">Consultar <span aria-hidden="true">→</span></a>
            ${more}
          </div>
        </div>
      </li>`;
    })
    .join('');

  // ---- tabela comercial
  const tabs = document.querySelector<HTMLElement>('[data-lines]')!;
  const body = document.querySelector<HTMLElement>('[data-pricing-body]')!;
  let line: Line = pricing.lines[0];
  let sizeId = '300';
  let qty = 1;

  tabs.innerHTML = pricing.lines
    .map((l, i) => `<button type="button" role="tab" class="tab" id="tab-${l.id}" aria-controls="pricing-panel" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-line="${l.id}">${l.label}</button>`)
    .join('');

  const priceOf = (l: Line, id: string): number | null => {
    if (!pricing.published) return null;
    const v = (l.prices as Record<string, number | null>)[id];
    return typeof v === 'number' ? v : null;
  };

  const render = () => {
    const size = pricing.sizes.find((s) => s.id === sizeId)!;
    const price = priceOf(line, sizeId);
    const area = ((size.width * size.height) / 10000).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    const msg = `Olá! Vim pelo site e quero um orçamento: ${line.title} ${size.width} × ${size.height} cm, quantidade ${qty}.`;
    const specs = 'specs' in line && line.specs ? `<dl class="quote__specs">${(line.specs as string[][]).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : '';
    const priceHtml = price !== null
      ? `<p class="quote__price">${brl.format(price)} <small>por ${line.unit}</small></p><p class="quote__total">Total: ${brl.format(price * qty)}</p>`
      : `<p class="quote__price quote__price--ask">Valor sob consulta</p><p class="quote__total">Receba a proposta com valores, prazo e frete para o seu CEP.</p>`;
    const conditions = pricing.conditions.published && pricing.conditions.items.length
      ? `<ul class="quote__cond">${(pricing.conditions.items as string[]).map((c) => `<li>${c}</li>`).join('')}</ul>` : '';

    body.innerHTML = `
      <div class="compare" id="pricing-panel" role="tabpanel" aria-labelledby="tab-${line.id}">
        <p class="compare__lede">${line.summary}</p>
        <div class="compare__head" aria-hidden="true"><span>Modelo</span><span>Largura em escala</span><span>Medidas</span><span>Indicação</span><span>Valor</span></div>
        <div class="compare__list" role="radiogroup" aria-label="Tamanho">
          ${pricing.sizes.map((s) => {
            const p = priceOf(line, s.id);
            return `<button type="button" role="radio" class="row" aria-checked="${s.id === sizeId}" data-row="${s.id}">
              <span class="row__name">PRO ${s.id}</span>
              <span class="row__bar"><i style="width:${(s.width / 450) * 100}%"></i></span>
              <span class="row__dims">${s.width} × ${s.height} cm</span>
              <span class="row__use">${s.use}</span>
              <span class="row__price">${p !== null ? brl.format(p) : 'Sob consulta'}</span>
            </button>`;
          }).join('')}
        </div>
        <ul class="compare__notes">${[pricing.production, ...pricing.notes].map((n) => `<li>${n}</li>`).join('')}</ul>
      </div>
      <aside class="quote" aria-label="Resumo do orçamento">
        <p class="quote__eyebrow">${line.label}</p>
        <h3 class="quote__title">${line.title} <span>${size.width} × ${size.height} cm</span></h3>
        <p class="quote__meta">${area} m² de comunicação · ${Math.round(size.width / 75)} × 3 módulos</p>
        <ul class="quote__inc">${line.includes.map((i) => `<li>${i}</li>`).join('')}</ul>
        ${specs}
        <div class="qty">
          <span id="qty-label">Quantidade</span>
          <div class="qty__ctrl" role="group" aria-labelledby="qty-label">
            <button type="button" data-qty="-1" aria-label="Diminuir quantidade">−</button>
            <output aria-live="polite">${qty}</output>
            <button type="button" data-qty="1" aria-label="Aumentar quantidade">+</button>
          </div>
        </div>
        ${priceHtml}
        ${conditions}
        <a class="btn btn--accent btn--lg quote__cta" href="${waLink(msg)}" target="_blank" rel="noopener" data-wa-static>Solicitar orçamento <span aria-hidden="true">→</span></a>
      </aside>`;
  };

  tabs.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-line]');
    if (!b) return;
    line = pricing.lines.find((l) => l.id === b.dataset.line)!;
    tabs.querySelectorAll<HTMLButtonElement>('[data-line]').forEach((t) => {
      t.setAttribute('aria-selected', String(t === b));
      t.tabIndex = t === b ? 0 : -1;
    });
    render();
  });
  tabs.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const all = Array.from(tabs.querySelectorAll<HTMLButtonElement>('[data-line]'));
    const i = all.findIndex((t) => t.getAttribute('aria-selected') === 'true') + (e.key === 'ArrowRight' ? 1 : -1);
    const t = all[(i + all.length) % all.length];
    t.focus();
    t.click();
  });
  body.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const row = t.closest<HTMLButtonElement>('[data-row]');
    if (row) { sizeId = row.dataset.row!; render(); body.querySelector<HTMLElement>(`[data-row="${sizeId}"]`)?.focus(); return; }
    const q = t.closest<HTMLButtonElement>('[data-qty]');
    if (q) { qty = Math.max(1, Math.min(99, qty + Number(q.dataset.qty))); render(); body.querySelector<HTMLElement>(`[data-qty="${q.dataset.qty}"]`)?.focus(); }
  });
  // tamanho escolhido na cena do Backdrop PRO vira o padrão da tabela
  document.addEventListener('size:change', (e) => { sizeId = (e as CustomEvent<string>).detail; render(); });

  render();
}
