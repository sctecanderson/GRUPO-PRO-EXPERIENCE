// Dados institucionais confirmados nos sites publicados do Grupo PRO (auditoria Fase 01).
// Números de anos/projetos ficam de fora até confirmação oficial.

import { getAttribution, onAttributionChange, type Attribution } from '../lib/attribution';
import { looksPersonal } from '../lib/privacy-guard';

// reexportado: a proteção mora em src/lib/privacy-guard.ts (módulo neutro, usado também pela captura)
export { looksPersonal };

export const site = {
  name: 'Grupo PRO Comunicação Visual',
  whatsapp: '5547992911559',
  whatsappLabel: '(47) 99291-1559',
  email: 'adm@proprintcv.com.br',
  instagram: 'https://www.instagram.com/grupoprocomunicacao/',
  facebook: 'https://www.facebook.com/Grupoprocomunicacao/',
  address: 'Rua José Laércio Gonzaga, 120 · Galpão 01 e 02 · Centro · Brusque/SC',
  mapsUrl: 'https://www.google.com/maps/place/Proprint+Comunica%C3%A7%C3%A3o+Visual+-+GRUPO+PRO+COMUNICA%C3%87%C3%83O/@-27.099001,-48.9082472,17z/data=!3m1!4b1!4m6!3m5!1s0x94df47f033c66395:0x4a1cefc22d0f5009!8m2!3d-27.099001!4d-48.9082472!16s%2Fg%2F11c1vknf4n',
  brands: [
    { name: 'ProPrint', area: 'Impressão digital', color: '#FF7B32' },
    { name: 'ProView', area: 'Fachadas e letreiros', color: '#FF5954' },
  ],
  nav: [
    { label: 'Início', href: '#inicio' },
    { label: 'Serviços', href: '#servicos' },
    { label: 'Portfólio', href: '#portfolio' },
    { label: 'Store', href: '#store' },
    { label: 'Eventos', href: '#eventos' },
    { label: 'Sobre', href: '#sobre' },
    { label: 'Contato', href: '#contato' },
  ],
};

/**
 * Contadores da abertura da pista (faixa preta, um por vez, nesta ordem).
 * Valores oficiais informados pelo cliente em 30/11/2026. Para atualizar, trocar só `value`.
 * `value: null` oculta o contador.
 */
export const stats: { value: number | null; prefix?: string; label: string }[] = [
  { value: 15, prefix: '+', label: 'Anos de experiência.' },
  { value: 23847, prefix: '+', label: 'Trabalhos realizados.' },
];

/**
 * Referência de rastreamento ao fim da mensagem do WhatsApp (lida pelo atendimento/Salesbot):
 *   Ref: gp1|L=<canal>,<fonte>,<meio>,<campanha>,<conteúdo>|F=<canal da 1ª origem>|P=<produto>
 * Campos sempre nesta ordem e posição (vazio fica vazio). Valores só com a-z 0-9 . _ - (nunca , | = espaço).
 * Fora da referência: utm_term, gclid, fbclid, msclkid e qualquer dado pessoal.
 */
const REF_MAX = 140; // limite rígido da referência completa, sem a linha em branco que a separa da mensagem
const REF_CAPS = { source: 20, medium: 16, campaign: 30, content: 24, product: 32 };

/** Identificador seguro: minúsculas, sem acento, delimitadores e símbolos viram "-"; valor com e-mail ou telefone vira vazio */
export function refToken(v: string, max: number): string {
  if (looksPersonal(v)) return '';
  return v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-').replace(/-{2,}/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, max).replace(/[-.]+$/, '');
}

/** Monta a referência; reduz campos opcionais (conteúdo, campanha, produto, fonte, meio) até caber, sem perder a estrutura */
export function buildRef(a: Attribution, produto = ''): string {
  for (const scale of [1, 0.5, 0.25, 0]) {
    const t = (v: string, cap: number) => refToken(v, Math.floor(cap * scale));
    const l = [a.last.channel, t(a.last.source, REF_CAPS.source), t(a.last.medium, REF_CAPS.medium), t(a.last.campaign, REF_CAPS.campaign), t(a.last.content, REF_CAPS.content)];
    const ref = `Ref: gp1|L=${l.join(',')}|F=${a.first.channel}|P=${t(produto, REF_CAPS.product)}`;
    if (ref.length <= REF_MAX) return ref;
  }
  return `Ref: gp1|L=${a.last.channel},,,,|F=${a.first.channel}|P=`; // no máximo ~40 caracteres
}

const WA_BASE = `https://wa.me/${site.whatsapp}?text=`;
const produtos = new Map<string, string>(); // produto de cada mensagem já montada, para refazer o link depois

/** Mensagem original, intacta, + referência ao final. Sem origem registrada (ou sem aceite), nada é acrescentado. */
export const waLink = (msg = 'Olá! Vim pelo site e gostaria de um orçamento.', opts?: { produto?: string }) => {
  if (opts?.produto) produtos.set(msg, opts.produto);
  const a = getAttribution();
  const text = a ? `${msg}\n\n${buildRef(a, opts?.produto)}` : msg;
  return `${WA_BASE}${encodeURIComponent(text)}`;
};

/** Refaz os links de WhatsApp já presentes na página: ganham ou perdem a referência conforme o aviso de cookies */
function refreshWaLinks() {
  document.querySelectorAll<HTMLAnchorElement>(`a[href^="${WA_BASE}"]`).forEach((link) => {
    const msg = (new URL(link.href).searchParams.get('text') ?? '').replace(/\n\nRef: gp1\|[^\n]*$/, '');
    link.href = waLink(msg, { produto: produtos.get(msg) });
  });
}
onAttributionChange(refreshWaLinks);
