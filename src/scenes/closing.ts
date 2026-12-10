import { site, waLink, refToken } from '../content/site';
import { services } from '../content/services';
import { products } from '../content/products';
import { gsap, reducedMotion, getLenis } from '../lib/motion';
import { registroTimeline } from '../lib/registro';
import { locationCardHtml } from '../components/location-card';

/* #SOMOSPRO, contato (formulário → WhatsApp, nada é armazenado) e footer com o Banner Roll-up de voltar ao topo. */

const CNPJ = '65.977.151/0001-40';
const RAZAO = 'Proprint Serviços de Comunicação Visual Ltda.';

export function initClosing() {
  // ---- #SOMOSPRO
  document.querySelector('[data-fronts]')!.innerHTML = site.brands
    .map((b) => `<li style="--c:${b.color}"><b>${b.name}</b><span>${b.area}</span></li>`)
    .join('');
  const aboutTitle = document.querySelector<HTMLElement>('[data-about] [data-reg]')!;
  if (!reducedMotion()) {
    const tl = registroTimeline(aboutTitle, { offset: 0.03 }).pause();
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { tl.play(); io.disconnect(); } }), { threshold: 0.4 });
    io.observe(aboutTitle);
    // só a sede tem parallax leve; os sócios ficam assentados na divisa com a seção verde
    gsap.fromTo('.about__ph--sede', { yPercent: 6 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.about__media', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  }

  // ---- contato
  const contactItems = `
    <li><span>WhatsApp</span><a href="${waLink()}" data-wa-static target="_blank" rel="noopener">${site.whatsappLabel}</a></li>
    <li><span>E-mail</span><a href="mailto:${site.email}">${site.email}</a></li>
    <li><span>Endereço</span><p>${site.address}</p></li>
    <li><span>Instagram</span><a href="${site.instagram}" target="_blank" rel="noopener">@grupoprocomunicacao</a></li>`;
  document.querySelector('[data-contact-list]')!.innerHTML = contactItems;

  const sel = document.querySelector<HTMLSelectElement>('[data-service-select]')!;
  sel.innerHTML = `<option value="">Selecione</option>` +
    [...services.map((s) => s.title), ...products.map((p) => p.name), 'Outro projeto'].map((t) => `<option>${t}</option>`).join('');

  const form = document.querySelector<HTMLFormElement>('[data-form]')!;
  const err = form.querySelector<HTMLElement>('[data-form-error]')!;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = new FormData(form);
    const nome = String(d.get('nome') || '').trim();
    const servico = String(d.get('servico') || '');
    // campos inválidos marcados e ligados à mensagem de erro (leitores de tela)
    const nomeEl = form.querySelector<HTMLInputElement>('#f-nome')!;
    for (const [el, ok] of [[nomeEl, !!nome], [sel, !!servico]] as const) {
      if (ok) { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }
      else { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'form-error'); }
    }
    if (!nome || !servico) {
      err.hidden = false;
      (nome ? sel : form.querySelector<HTMLInputElement>('#f-nome')!).focus();
      return;
    }
    err.hidden = true;
    const parts = [
      `Olá! Sou ${nome}${d.get('empresa') ? `, da ${d.get('empresa')}` : ''}.`,
      `Tenho interesse em: ${servico}.`,
      d.get('cidade') ? `Cidade: ${d.get('cidade')}.` : '',
      d.get('msg') ? `Detalhes: ${d.get('msg')}` : '',
    ].filter(Boolean);
    window.dispatchEvent(new CustomEvent('lead:whatsapp', { detail: servico }));
    // identificador estável: produto da loja pelo id; serviço pelo título sem acento (o texto da opção não muda)
    const produto = products.find((p) => p.name === servico)?.id ?? refToken(servico, 32);
    window.open(waLink(parts.join(' '), { produto }), '_blank', 'noopener');
  });

  // ---- footer
  document.querySelector('[data-ftr-brands]')!.innerHTML = [
    ...site.brands.map((b) => `<li><span class="ftr__dot" style="--c:${b.color}"></span>${b.name} <small>${b.area}</small></li>`),
    `<li><a href="#store">Grupo PRO Store</a></li>`,
    `<li><a href="#portfolio">Portfólio</a></li>`,
    `<li><a href="#sobre">#SOMOSPRO</a></li>`,
    `<li><a href="#contato">Contato</a></li>`,
  ].join('');
  document.querySelector('[data-ftr-services]')!.innerHTML = services.map((s) => `<li><a href="#servicos">${s.title}</a></li>`).join('');
  document.querySelector('[data-ftr-products]')!.innerHTML = [
    ...products.map((p) => `<li><a href="${p.anchor ?? '#store'}">${p.name}</a></li>`),
    `<li><a href="#tabela">Tabela comercial</a></li>`,
  ].join('');
  document.querySelector('[data-ftr-contact]')!.innerHTML = `
    <li><a href="#contato">Formulário de contato</a></li>
    <li><a href="${waLink()}" data-wa-static target="_blank" rel="noopener">WhatsApp ${site.whatsappLabel}</a></li>
    <li><a href="mailto:${site.email}">${site.email}</a></li>
    <li><a href="${site.instagram}" target="_blank" rel="noopener">Instagram</a> · <a href="${site.facebook}" target="_blank" rel="noopener">Facebook</a></li>
    <li class="ftr__addr">${site.address}</li>`;
  const mapSlot = document.querySelector<HTMLElement>('[data-ftr-map]');
  if (mapSlot) mapSlot.innerHTML = locationCardHtml();
  document.querySelector('[data-ftr-legal]')!.textContent =
    `© ${new Date().getFullYear()} Grupo PRO Comunicação. ${RAZAO} · CNPJ ${CNPJ}. Todos os direitos reservados.`;

  // ---- Banner Roll-up: o banner recolhe para dentro da base enquanto a página sobe
  const roll = document.querySelector<HTMLButtonElement>('[data-rollup]')!;
  const banner = roll.querySelector<HTMLElement>('.rollup__banner')!;
  roll.addEventListener('click', () => {
    if (!reducedMotion()) {
      gsap.to(banner, { scaleY: 0.04, duration: 0.6, ease: 'power3.in' });
      gsap.to(banner, { scaleY: 1, duration: 0.7, ease: 'power3.out', delay: 1.9 });
    }
    const l = getLenis();
    if (l) l.scrollTo(0, { duration: 1.8 }); else scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    (document.querySelector<HTMLElement>('.hdr__logo'))?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
  });
}
