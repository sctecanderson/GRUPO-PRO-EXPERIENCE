import { site, waLink } from '../content/site';
import { getLenis, scrollToTarget } from '../lib/motion';

export function initHeader() {
  const hdr = document.querySelector<HTMLElement>('[data-hdr]')!;
  const nav = document.querySelector<HTMLElement>('[data-nav]')!;
  const menu = document.querySelector<HTMLElement>('[data-menu]')!;
  const menuNav = document.querySelector<HTMLElement>('[data-menu-nav]')!;
  const btn = document.querySelector<HTMLButtonElement>('[data-menu-btn]')!;

  // Símbolo de toldo da Store: 3 partes (verde | branco | verde) com abas arredondadas, sem nome/logo Grupo PRO
  const storeAwning = `<svg class="store-mark__icon" viewBox="0 0 48 20" aria-hidden="true" focusable="false">
    <path class="store-mark__white" d="M18.1 2H29.9L31.4 11.5L31 12.5A7 6 0 0 1 17 12.5L16.6 11.5Z"/>
    <path class="store-mark__green" d="M7.5 2H18.5L17 11.5V12.5A7 6 0 0 1 3 12.5V11.5Z"/>
    <path class="store-mark__green" d="M29.5 2H40.5L45 11.5V12.5A7 6 0 0 1 31 12.5V11.5Z"/>
    <path class="store-mark__fold" d="M3 11.5H45"/>
  </svg>`;
  const isStore = (l: { href: string }) => l.href.endsWith('#store');

  // fora da home (página /valores/) as âncoras das seções apontam para a home
  const onValores = document.body.dataset.page === 'valores';
  const base = onValores ? '/' : '';
  const links = site.nav.map((l) => ({ ...l, href: base + l.href }));
  nav.innerHTML = links
    .map((l) => (isStore(l)
      ? `<a class="hdr__store" href="${l.href}" aria-label="Store">${storeAwning}<span class="store-mark__label">STORE</span></a>`
      : `<a href="${l.href}">${l.label}</a>`))
    .join('');
  const coreLinks = links.filter((l) => l.label !== 'Contato');
  const contactLink = links.find((l) => l.label === 'Contato') ?? { label: 'Contato', href: `${base}#contato` };
  menuNav.innerHTML = [...coreLinks, { label: 'Valores', href: onValores ? '#backdrop' : '/valores/' }, contactLink]
    .map((l, i) => (isStore(l)
      ? `<a class="menu__store" href="${l.href}" style="transition-delay:${40 + i * 28}ms"><small>0${i + 1}</small>STORE</a>`
      : `<a href="${l.href}" style="transition-delay:${40 + i * 28}ms"><small>0${i + 1}</small>${l.label}</a>`))
    .join('');

  const brandItems = site.brands.map((b) => `<li style="--c:${b.color}"><b>${b.name}</b><span>${b.area}</span></li>`).join('');
  document.querySelector('[data-brands]')!.innerHTML = brandItems;
  const inline = document.querySelector('[data-brands-inline]'); // só na home (abertura)
  if (inline) inline.innerHTML = site.brands
    .map((b) => `<li style="--c:${b.color}">${b.name} <span>${b.area}</span></li>`)
    .join('');
  document.querySelector('[data-contact]')!.innerHTML = `
    <a href="${waLink()}" data-wa-static target="_blank" rel="noopener">WhatsApp ${site.whatsappLabel}</a>
    <a href="mailto:${site.email}">${site.email}</a>
    <a href="${site.instagram}" target="_blank" rel="noopener">Instagram @grupoprocomunicacao</a>
    <span style="color:var(--mute)">${site.address}</span>`;

  document.querySelectorAll<HTMLAnchorElement>('[data-wa]').forEach((a) => {
    a.href = waLink(a.dataset.waMsg);
  });

  // Menu completo
  let open = false;
  const setOpen = (v: boolean) => {
    open = v;
    btn.setAttribute('aria-expanded', String(v));
    btn.querySelector('.hdr__menu-label')!.textContent = v ? 'Fechar' : 'Menu';
    btn.setAttribute('aria-label', v ? 'Fechar menu' : 'Abrir menu'); // no celular o rótulo visível fica oculto
    hdr.classList.remove('is-hidden');
    // menu aberto: o resto da página fica inerte (Tab não sai para o conteúdo coberto)
    document.querySelectorAll<HTMLElement>('main, footer, .a11y').forEach((el) => { el.inert = v; });
    if (v) {
      menu.hidden = false;
      menu.scrollTop = 0; // reabre sempre do início
      hdr.classList.add('is-menu');
      requestAnimationFrame(() => menu.classList.add('is-open'));
      getLenis()?.stop();
      document.body.style.overflow = 'hidden';
      menuNav.querySelector('a')?.focus({ preventScroll: true });
    } else {
      menu.classList.remove('is-open');
      hdr.classList.remove('is-menu');
      getLenis()?.start();
      document.body.style.overflow = '';
      setTimeout(() => { if (!open) menu.hidden = true; }, 700);
    }
  };
  btn.addEventListener('click', () => setOpen(!open));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { setOpen(false); btn.focus(); } });

  // Âncoras internas com rolagem suave
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href')!;
    const target = id.length > 1 ? document.querySelector<HTMLElement>(id) : null;
    const wasOpen = open;
    if (wasOpen) setOpen(false);
    if (!target) return;
    e.preventDefault();
    if (wasOpen) {
      // aguarda restauração de body.overflow e main.inert antes de iniciar a rolagem
      requestAnimationFrame(() => requestAnimationFrame(() => scrollToTarget(target)));
    } else {
      scrollToTarget(target);
    }
  });

  // Esconde ao descer, mostra ao subir
  let last = scrollY;
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = scrollY;
      if (!open) hdr.classList.toggle('is-hidden', y > last && y > 160);
      hdr.classList.toggle('is-solid', y > innerHeight * 0.6);
      last = y;
      ticking = false;
    });
  };
  addEventListener('scroll', onScroll, { passive: true });
}
