import pricing from '../content/pricing.json';
import store from '../content/store.json';
import { products, categories, type CategoryId } from '../content/products';
import { picture } from '../lib/media';
import { waLink } from '../content/site';
import { storePrices, backdrop as bdModels, balcao, balcaoEconomia, blackout, reposicao, type Offer } from '../content/valores';
import { gsap, reducedMotion } from '../lib/motion';

/*
 * Store (vitrine) + tabela comercial.
 * Vitrine: benefícios, categorias e produtos. Preço: src/content/valores.ts (storePrices, mesma fonte da página /valores/);
 * sem preço lá → src/content/store.json (hoje "Sob consulta").
 * Tabela: tamanhos e textos de src/content/pricing.json; preços de src/content/valores.ts. Sem preço → "Valor sob consulta".
 */

type Line = (typeof pricing.lines)[number];
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** ícones de traço (24px) da faixa de benefícios */
const ICONS: Record<string, string> = {
  truck: '<path d="M3 6h11v9H3zM14 9h4l3 3v3h-7"/><circle cx="7" cy="17" r="1.6"/><circle cx="17" cy="17" r="1.6"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
  card: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/>',
  factory: '<path d="M3 20V10l5 3V10l5 3V6h4l1 14z"/><path d="M3 20h18"/>',
  brush: '<path d="M14 4l6 6-8 8H6v-6z"/><path d="M11 7l6 6"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8M8 13h5"/>',
};

type Price = { min: number; max: number | null } | null;
const priceHtml = (id: string) => {
  if (id in storePrices) return `<p class="price"><span class="price__label">A partir de</span><b>${brl.format(storePrices[id])}</b></p>`;
  const p = (store.prices as Record<string, Price>)[id];
  if (!store.showPrices || !p) return `<p class="price price--ask"><span class="price__label">Valor</span><b>Sob consulta</b></p>`;
  const max = p.max && p.max > p.min ? `<span class="price__max">até ${brl.format(p.max)}</span>` : '';
  return `<p class="price"><span class="price__label">${p.max && p.max > p.min ? 'A partir de' : 'Valor'}</span><b>${brl.format(p.min)}</b>${max}</p>`;
};

export function initStore() {
  // ---- benefícios (só os confirmados)
  document.querySelector<HTMLElement>('[data-perks]')!.innerHTML = store.benefits
    .filter((b) => b.confirmed)
    .map((b) => `<li class="perk"><svg class="perk__icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[b.icon] ?? ''}</svg><span><b>${b.title}</b><small>${b.detail}</small></span></li>`)
    .join('');

  // ---- categorias: filtram a vitrine; sem produto na vitrine → pedido sob encomenda pelo WhatsApp
  const cats = document.querySelector<HTMLElement>('[data-cats]')!;
  cats.innerHTML = categories
    .map((c) => {
      const pic = picture({ name: c.img, widths: [160, 320], sizes: '(max-width: 767px) 22vw, 128px', alt: '' });
      const count = products.filter((p) => p.category === c.id).length;
      if (count) return `<li><button type="button" class="cat" data-cat="${c.id}" aria-pressed="false"><span class="cat__img">${pic}</span><span class="cat__label">${c.label}</span><small>${count} ${count > 1 ? 'produtos' : 'produto'}</small></button></li>`;
      return `<li><a class="cat" href="${waLink(`Olá! Vim pelo site do Grupo PRO e gostaria de solicitar um orçamento para ${c.order ?? c.label}.`, { produto: `cat-${c.id}` })}" target="_blank" rel="noopener" data-wa-static><span class="cat__img">${pic}</span><span class="cat__label">${c.label}</span><small>Sob encomenda</small></a></li>`;
    })
    .join('');

  // ---- vitrine
  const grid = document.querySelector<HTMLElement>('[data-products]')!;
  const status = document.querySelector<HTMLElement>('[data-store-status]')!;
  grid.innerHTML = products
    .map((p) => {
      const main = picture({ name: p.img, widths: [480, 960], sizes: '(max-width: 559px) 46vw, (max-width: 1199px) 31vw, 23vw', alt: p.name, className: 'product__img' });
      const alt = p.hover ? `<span class="product__alt">${picture({ name: p.hover.img, widths: [480, 960], sizes: '(max-width: 559px) 46vw, (max-width: 1199px) 31vw, 23vw', alt: p.hover.alt })}</span>` : '';
      // toque: acesso à segunda imagem sem depender de hover
      const swap = p.hover ? `<button type="button" class="product__swap" data-swap aria-pressed="false" aria-label="Ver outra foto de ${p.name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg></button>` : '';
      const cat = categories.find((c) => c.id === p.category)?.label ?? 'Sinalização';
      // linha do link secundário sempre reservada: preço e botões alinhados entre os cards
      const wa = waLink(`Olá! Vim pelo site do Grupo PRO e gostaria de solicitar um orçamento para o ${p.name}.`, { produto: p.id });
      // produtos com página de valores: CTA principal leva aos valores; o orçamento pelo WhatsApp continua como link
      const cta = p.valores
        ? `<a class="btn btn--destaque product__cta" href="${p.valores.href}">${p.valores.label}</a>`
        : `<a class="btn btn--dark product__cta" href="${wa}" data-wa-static target="_blank" rel="noopener">Solicitar orçamento</a>`;
      const more = p.valores
        ? `<a class="product__link" href="${wa}" data-wa-static target="_blank" rel="noopener">Solicitar orçamento</a>`
        : p.anchor ? `<a class="product__link" href="${p.anchor}">${p.anchorLabel ?? 'Ver opções'}</a>` : '<span class="product__link product__link--empty" aria-hidden="true"></span>';
      return `<li class="product ${p.hover ? 'has-alt' : ''}" data-product data-cat="${p.category ?? ''}">
        <div class="product__media">${main}${alt}${swap}</div>
        <div class="product__body">
          <p class="product__cat">${cat}</p>
          <h3>${p.name}</h3>
          <p class="product__text">${p.text}</p>
          <ul class="product__specs">${p.specs.map((s) => `<li>${s}</li>`).join('')}</ul>
          ${priceHtml(p.id)}
          <div class="product__actions">
            ${cta}
            ${more}
          </div>
        </div>
      </li>`;
    })
    .join('') + `<li class="product product--custom">
      <div class="product__body">
        <p class="product__cat">Sob medida</p>
        <h3>Precisa de outro formato?</h3>
        <p class="product__text">Letras em PVC, adesivos, banners e estruturas em outros tamanhos e materiais, produzidos sob encomenda pela nossa equipe.</p>
        <div class="product__actions">
          <a class="btn btn--accent product__cta" href="${waLink('Olá! Vim pelo site do Grupo PRO e gostaria de solicitar um orçamento para um produto sob medida.', { produto: 'sob-medida' })}" data-wa-static target="_blank" rel="noopener">Falar com a equipe</a>
        </div>
      </div>
    </li>`;

  const items = Array.from(grid.querySelectorAll<HTMLElement>('[data-product]'));
  let active: CategoryId | null = null;
  const applyFilter = (id: CategoryId | null) => {
    active = id;
    cats.querySelectorAll<HTMLButtonElement>('[data-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === id)));
    items.forEach((li) => { li.hidden = !!id && li.dataset.cat !== id; });
    const label = categories.find((c) => c.id === id)?.label;
    status.innerHTML = id
      ? `Mostrando <b>${label}</b> · ${items.filter((li) => !li.hidden).length} de ${items.length} produtos <button type="button" class="store__all" data-all>Ver todos</button>`
      : '';
  };
  cats.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-cat]');
    if (!b) return;
    applyFilter(active === b.dataset.cat ? null : (b.dataset.cat as CategoryId));
    grid.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
  });
  status.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-all]')) applyFilter(null); });
  grid.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-swap]');
    if (!b) return;
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    b.closest('.product')!.classList.toggle('is-alt', on);
  });

  // entrada suave dos cards (sem animação com movimento reduzido)
  if (!reducedMotion()) {
    const cards = Array.from(grid.querySelectorAll<HTMLElement>('.product'));
    gsap.set(cards, { opacity: 0, y: 28 });
    cards.forEach((el, i) => {
      gsap.to(el, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', delay: (i % 4) * 0.07, scrollTrigger: { trigger: el, start: 'top 92%', once: true } });
    });
  }

  // ---- tabela comercial
  const tabs = document.querySelector<HTMLElement>('[data-lines]')!;
  const body = document.querySelector<HTMLElement>('[data-pricing-body]')!;
  let line: Line = pricing.lines[0];
  let sizeId = '300';
  let qty = 1;

  tabs.innerHTML = pricing.lines
    .map((l, i) => `<button type="button" role="tab" class="tab" id="tab-${l.id}" aria-controls="pricing-panel" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-line="${l.id}">${l.label}</button>`)
    .join('');

  // preço à vista por linha e tamanho (fonte única: valores.ts); combo = Backdrop PRO + Balcão PRO no combo (sem duplo desconto)
  const offers: Record<string, (id: string) => Offer | undefined> = {
    backdrop: (id) => bdModels.find((m) => m.id === id)?.offer,
    blackout: (id) => blackout[id as keyof typeof blackout],
    tecido: (id) => reposicao[id as keyof typeof reposicao],
  };
  const backdropPriceOf = (id: string): number | null => bdModels.find((m) => m.id === id)?.offer.avista ?? null;
  const priceOf = (l: Line, id: string): number | null => {
    if (l.id === 'combo') {
      const bd = backdropPriceOf(id);
      return bd !== null ? bd + balcao.combo.avista : null;
    }
    return offers[l.id]?.(id)?.avista ?? null;
  };

  const render = () => {
    const size = pricing.sizes.find((s) => s.id === sizeId)!;
    const price = priceOf(line, sizeId);
    const bdPrice = line.id === 'combo' ? backdropPriceOf(sizeId) : null;
    const area = ((size.width * size.height) / 10000).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    const msg = `Olá! Vim pelo site e quero um orçamento: ${line.title} ${size.width} × ${size.height} cm, quantidade ${qty}.`;
    const specs = 'specs' in line && line.specs ? `<dl class="quote__specs">${(line.specs as string[][]).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : '';
    const comboBreakdown = line.id === 'combo' && bdPrice !== null && price !== null
      ? `<dl class="quote__breakdown" data-combo-breakdown>
          <div><dt>Backdrop PRO ${size.id}</dt><dd>${brl.format(bdPrice)}</dd></div>
          <div><dt>Balcão PRO (no combo)</dt><dd>${brl.format(balcao.combo.avista)}</dd></div>
          <div class="quote__breakdown-total"><dt>Total do combo à vista</dt><dd>${brl.format(price)}</dd></div>
        </dl>
        <p class="quote__save" data-combo-save>Economia de ${brl.format(balcaoEconomia)} no balcão (avulso ${brl.format(balcao.avulso.avista)})${qty > 1 ? ` · Economia total: ${brl.format(balcaoEconomia * qty)}` : ''}</p>`
      : '';
    const priceHtml = price !== null
      ? `${comboBreakdown}<p class="quote__price">${brl.format(price)} <small>por ${line.unit}${line.id === 'combo' ? ' à vista' : ''}</small></p><p class="quote__total">${line.id === 'combo' ? 'Total à vista' : 'Total'}: ${brl.format(price * qty)}</p>`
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
        <a class="btn btn--accent btn--lg quote__cta" href="${waLink(msg, { produto: `${line.id}-${sizeId}` })}" target="_blank" rel="noopener" data-wa-static>Solicitar orçamento <span aria-hidden="true">→</span></a>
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
