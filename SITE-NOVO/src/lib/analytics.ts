// Integrações preservadas do site atual (GA4, Google Ads, Meta Pixel, Microsoft Clarity).
// Regras: só no domínio de produção; nada carrega antes do consentimento (src/lib/consent.ts);
// medição → GA4 + Clarity; marketing → Google Ads + Meta Pixel. Google Consent Mode v2 com padrão "negado".
// Nenhum contêiner GTM novo. Eventos: contact_whatsapp/Contact (cliques) e generate_lead/Lead (formulário).

import { getConsent, onConsentChange, type Consent } from './consent';

const IDS = {
  ga4: 'G-DJQ90WRLZR',
  ads: 'AW-18455862328',
  pixel: '1572041594412395',
  clarity: 'y2e6juch7i',
};

declare global {
  interface Window { dataLayer: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void; }
}

const isProd = () => import.meta.env.PROD && /(^|\.)grupopro\.art\.br$/.test(location.hostname);

function inject(src: string) {
  const s = document.createElement('script');
  s.async = true; s.src = src;
  document.head.appendChild(s);
}

const loaded = { gtag: false, ga4: false, ads: false, pixel: false, clarity: false };

function ensureGtag() {
  if (loaded.gtag) return;
  loaded.gtag = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); }; // eslint-disable-line prefer-rest-params
  window.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
  window.gtag('js', new Date());
  inject(`https://www.googletagmanager.com/gtag/js?id=${IDS.ga4}`);
}

function apply(c: Consent) {
  if (c.analytics || c.marketing) {
    ensureGtag();
    window.gtag!('consent', 'update', {
      analytics_storage: c.analytics ? 'granted' : 'denied',
      ad_storage: c.marketing ? 'granted' : 'denied',
      ad_user_data: c.marketing ? 'granted' : 'denied',
      ad_personalization: c.marketing ? 'granted' : 'denied',
    });
  }
  if (c.analytics && !loaded.ga4) { loaded.ga4 = true; window.gtag!('config', IDS.ga4); }
  if (c.analytics && !loaded.clarity) {
    loaded.clarity = true;
    const f = window as any; // eslint-disable-line @typescript-eslint/no-explicit-any
    f.clarity = f.clarity || function (...a: unknown[]) { (f.clarity.q = f.clarity.q || []).push(a); };
    inject(`https://www.clarity.ms/tag/${IDS.clarity}`);
  }
  if (c.marketing && !loaded.ads) { loaded.ads = true; window.gtag!('config', IDS.ads); }
  if (c.marketing && !loaded.pixel) {
    loaded.pixel = true;
    const f = window as any; // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!f.fbq) {
      const n: any = (f.fbq = function (...args: unknown[]) { n.callMethod ? n.callMethod(...args) : n.queue.push(args); }); // eslint-disable-line
      f._fbq = n; n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
      inject('https://connect.facebook.net/en_US/fbevents.js');
    }
    window.fbq!('init', IDS.pixel);
    window.fbq!('track', 'PageView');
  }
}

export function initAnalytics() {
  if (!isProd()) return;

  const c = getConsent();
  if (c) apply(c);
  onConsentChange((next, prev) => {
    // retirada de consentimento: scripts já carregados não podem ser descarregados → recarrega a página limpa
    const revoked = (prev?.analytics && !next.analytics) || (prev?.marketing && !next.marketing);
    if (revoked) { location.reload(); return; }
    apply(next);
  });

  // Um evento por clique em WhatsApp (delegação única); só dispara se a ferramenta foi autorizada
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-wa], a[data-wa-static]');
    if (!a) return;
    if (loaded.ga4 || loaded.ads) window.gtag?.('event', 'contact_whatsapp', { link_text: a.textContent?.trim().slice(0, 60) });
    if (loaded.pixel) window.fbq?.('track', 'Contact');
  });
  window.addEventListener('lead:whatsapp', (e) => {
    if (loaded.ga4 || loaded.ads) window.gtag?.('event', 'generate_lead', { service: (e as CustomEvent<string>).detail });
    if (loaded.pixel) window.fbq?.('track', 'Lead');
  });
}
