// Origem do visitante: captura e classificação (UTM, identificadores de clique e referrer).
// Guarda a primeira e a última origem em sessionStorage (vale só para esta aba, some ao fechá-la).
// Só entram aqui parâmetros de campanha normalizados e limitados: nunca URL completa, query string, hash,
// e-mail ou telefone (src/lib/privacy-guard.ts, na gravação e na leitura; heurística, com limites documentados lá).
// Minimização: gclid, fbclid, msclkid e utm_term só são lidos da URL para classificar o canal (presença) e NÃO são
// gravados; a página de entrada (landing) também não é gravada.
// Não dispara eventos de medição nem faz requisições; quem consome é getAttribution().
// Depende do aceite da categoria "marketing" (src/lib/consent.ts). Pendência: validação LGPD do texto.

import { allowsOrigin, getConsent, onConsentChange } from './consent';
import { looksPersonal } from './privacy-guard';

export type Channel = 'paid' | 'organic' | 'social' | 'referral' | 'direct' | 'other';

export interface Touch {
  channel: Channel;
  source: string;
  medium: string;
  campaign: string;
  content: string;
  /** só o domínio do referrer externo, sem caminho nem query; vazio se o host tiver padrão evidente de e-mail ou telefone */
  referrer: string;
  ts: string;
}

export interface Attribution { first: Touch; last: Touch }

const KEY = 'gp-attr-v1';
const MAX_PARAM = 80;
const MAX_CLICK_ID = 200;
const MAX_HOST = 100;

const PAID_MEDIUM = /^(cpc|ppc|cpm|cpv|cpa|paid.*|display|banner|retargeting|remarketing)$/;
const SOCIAL_MEDIUM = /^(social|social-network|social-media|sm|paid-social|organic-social)$/;
// Só hosts de busca de fato (o referrer já vem sem "www."): mail.google.com, accounts.google.com, mail.yahoo.com etc. não são busca
const SEARCH_HOST = /^(?:google\.(?:com?\.[a-z]{2}|[a-z]{2,3})|(?:[a-z0-9-]+\.)?(?:bing\.com|duckduckgo\.com|ecosia\.org|baidu\.com)|yandex\.[a-z]{2,3}(?:\.[a-z]{2})?|search\.brave\.com|(?:[a-z]{2}\.)?search\.yahoo\.(?:com|co\.jp)|com\.google\.android\.googlequicksearchbox)$/;
const SOCIAL_HOST = /(^|\.)(facebook\.com|instagram\.com|t\.co|twitter\.com|x\.com|linkedin\.com|lnkd\.in|youtube\.com|youtu\.be|com\.google\.android\.youtube|tiktok\.com|pinterest\.[a-z.]+|reddit\.com)$/;
const OWN_HOST = /(^|\.)grupopro\.art\.br$/;

/** UTM: minúsculas, sem espaços nas pontas, sem caracteres de controle, tamanho limitado; valor com "@" ou com padrão
 *  evidente de e-mail/telefone (privacy-guard) é descartado por inteiro */
function cleanParam(v: string | null): string {
  if (!v) return '';
  const s = v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  return s.includes('@') || looksPersonal(s) ? '' : s.slice(0, MAX_PARAM);
}

/** Identificador de clique (gclid, fbclid, msclkid): diferencia maiúsculas; só caracteres de um identificador */
function cleanClickId(v: string | null): string {
  if (!v) return '';
  const s = v.trim();
  return /^[A-Za-z0-9._\-]+$/.test(s) ? s.slice(0, MAX_CLICK_ID) : '';
}

const stripWww = (h: string) => h.toLowerCase().replace(/^www\./, '');

/** Domínio do referrer externo; vazio se não há referrer, se é inválido ou se é o próprio site */
export function externalReferrerHost(referrer: string, ownHostname: string): string {
  if (!referrer) return '';
  let host = '';
  try { host = stripWww(new URL(referrer).hostname); } catch { return ''; }
  if (!host || host === stripWww(ownHostname) || OWN_HOST.test(host)) return '';
  return host.slice(0, MAX_HOST);
}

/** Host do referrer só é GRAVADO se não tiver padrão evidente de e-mail ou telefone. A classificação do canal continua
 *  usando o host original (externalReferrerHost), então um referrer externo segue sendo "referral" mesmo sem ser gravado. */
const storableHost = (h: string) => (looksPersonal(h) ? '' : h);

/** term e os identificadores de clique existem só para classificar o canal; nada disso é gravado (ver buildTouch).
 *  tagged: a URL trouxe algum utm_*, mesmo que o valor tenha sido rejeitado pela proteção de dados pessoais */
export interface RawSignals {
  source: string; medium: string; campaign: string; content: string; term: string;
  gclid: string; fbclid: string; msclkid: string; referrerHost: string; tagged?: boolean;
}

/** Regras de canal (função pura): pago > mídia declarada > referrer */
export function classify(s: RawSignals): Channel {
  if (s.gclid || s.fbclid || s.msclkid || PAID_MEDIUM.test(s.medium)) return 'paid';
  if (s.medium) {
    if (s.medium === 'organic') return 'organic';
    if (SOCIAL_MEDIUM.test(s.medium)) return 'social';
    if (s.medium === 'referral') return 'referral';
    return 'other'; // e-mail, afiliado, qr etc.: mídia declarada fora das cinco categorias
  }
  if (s.referrerHost) {
    if (SEARCH_HOST.test(s.referrerHost)) return 'organic';
    if (SOCIAL_HOST.test(s.referrerHost)) return 'social';
    return 'referral';
  }
  return s.source || s.campaign || s.content || s.term || s.tagged ? 'other' : 'direct';
}

function readSignals(): RawSignals {
  const q = new URLSearchParams(location.search);
  return {
    source: cleanParam(q.get('utm_source')),
    medium: cleanParam(q.get('utm_medium')),
    campaign: cleanParam(q.get('utm_campaign')),
    content: cleanParam(q.get('utm_content')),
    term: cleanParam(q.get('utm_term')),
    gclid: cleanClickId(q.get('gclid')),
    fbclid: cleanClickId(q.get('fbclid')),
    msclkid: cleanClickId(q.get('msclkid')),
    referrerHost: externalReferrerHost(document.referrer, location.hostname),
    tagged: ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].some((k) => (q.get(k) ?? '').trim() !== ''),
  };
}

function buildTouch(s: RawSignals): Touch {
  return {
    channel: classify(s),
    source: s.source, medium: s.medium, campaign: s.campaign, content: s.content,
    referrer: storableHost(s.referrerHost),
    ts: new Date().toISOString(),
  };
}

const CHANNELS: Channel[] = ['paid', 'organic', 'social', 'referral', 'direct', 'other'];

/** Valida e normaliza de novo um toque lido do storage: reaplica a limpeza e a proteção de dados pessoais, e descarta
 *  qualquer campo fora do formato atual (dados antigos com term, gclid, fbclid, msclkid ou landing perdem esses campos) */
function sanitizeTouch(t: unknown): Touch | null {
  if (!t || typeof t !== 'object') return null;
  const o = t as Record<string, unknown>;
  const str = (k: string) => (typeof o[k] === 'string' ? (o[k] as string) : '');
  if (!CHANNELS.includes(o.channel as Channel)) return null;
  return {
    channel: o.channel as Channel,
    source: cleanParam(str('source')), medium: cleanParam(str('medium')), campaign: cleanParam(str('campaign')),
    content: cleanParam(str('content')),
    referrer: storableHost(str('referrer').slice(0, MAX_HOST)),
    ts: str('ts').slice(0, 30),
  };
}

let memory: Attribution | null = null; // reserva quando sessionStorage não está disponível

function load(): Attribution | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as { first?: unknown; last?: unknown };
      const first = sanitizeTouch(p.first);
      const last = sanitizeTouch(p.last);
      if (first && last) {
        const clean = JSON.stringify({ first, last });
        if (clean !== raw) { try { sessionStorage.setItem(KEY, clean); } catch { /* sem storage */ } } // regrava já sanitizado: some o que não passou
        return { first, last };
      }
    }
  } catch { /* storage indisponível ou conteúdo inválido */ }
  return memory;
}

function save(a: Attribution) {
  memory = a;
  try { sessionStorage.setItem(KEY, JSON.stringify(a)); } catch { /* navegação privada: vale só na memória desta página */ }
}

/** Mesma origem (ignora horário e página de entrada): evita regravar a mesma campanha */
const same = (a: Touch, b: Touch) =>
  (['channel', 'source', 'medium', 'campaign', 'content', 'referrer'] as const).every((k) => a[k] === b[k]);

/** Recarregar ou voltar no histórico repete o referrer original: não conta como nova origem */
const isRepeatNavigation = () => {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  return nav?.type === 'reload' || nav?.type === 'back_forward';
};

/** A origem só é registrada e usada com marketing aceito e aceite do texto atual sobre a origem */
const allowed = () => allowsOrigin(getConsent());

/** Apaga o que houver registrado (sem aceite, ou aceite retirado) */
function clear() {
  memory = null;
  try { sessionStorage.removeItem(KEY); } catch { /* sem storage */ }
}

const changeListeners: (() => void)[] = [];
/** Avisa quando a origem passa a ser registrada ou é apagada por uma mudança no aviso de cookies */
export const onAttributionChange = (fn: () => void) => changeListeners.push(fn);

let watching = false;
function watchConsent() {
  if (watching) return;
  watching = true;
  onConsentChange((next, previous) => {
    if (allowsOrigin(next) === allowsOrigin(previous)) return;
    if (allowsOrigin(next)) capture(); // aceite nesta página: a URL de entrada ainda está aqui
    else clear();
    changeListeners.forEach((fn) => fn());
  });
}

/**
 * Registra a origem da visita atual, somente com aceite de marketing: sem ele nada é lido da URL nem gravado, e o
 * que existir é apagado. Quem aceita só depois de ter ido para outra página perde a origem de entrada.
 * - Primeira origem: gravada uma vez por sessão, mesmo que seja tráfego direto.
 * - Última origem: começa igual à primeira e só muda com uma nova origem identificável (canal diferente de "direct").
 * - Navegação interna, recarga e visita direta não sobrescrevem nada.
 */
export function initAttribution(): Attribution | null {
  watchConsent();
  if (!allowed()) { clear(); return null; }
  return capture();
}

function capture(): Attribution {
  const current = load();
  if (current && isRepeatNavigation()) return current;

  const touch = buildTouch(readSignals());
  if (!current) {
    const a = { first: touch, last: touch };
    save(a);
    return a;
  }
  if (touch.channel !== 'direct' && !same(current.last, touch)) {
    const a = { first: current.first, last: touch };
    save(a);
    return a;
  }
  return current;
}

/** Origem registrada nesta sessão (null sem aceite de marketing ou se initAttribution ainda não rodou) */
export const getAttribution = (): Attribution | null => (allowed() ? load() : null);
