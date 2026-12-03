// Módulo neutro (sem dependências): heurística que reconhece padrões EVIDENTES de e-mail e telefone brasileiro em um texto.
// Usado por src/lib/attribution.ts (antes de gravar e ao ler o sessionStorage) e por src/content/site.ts (referência do WhatsApp).
// É uma heurística: NÃO garante detectar todo dado pessoal. Não detecta nome sozinho, número sem DDD sem formatação,
// fixo sem formatação, domínio de e-mail colado sem marcador nem texto livre com dado sensível. Não substitui o cuidado de
// quem monta os links de campanha: nunca coloque dado pessoal em parâmetros UTM.

/**
 * Proteção de dados pessoais nos valores de atribuição (UTM guardada e referência do WhatsApp). Um valor com padrão evidente de e-mail ou telefone é
 * descartado por inteiro (nunca "limpo" ou mascarado), o que leva junto o nome que vier no mesmo valor.
 *
 * E-mail: "@" (também largura total, %40, &#64;), marcadores ofuscados com identificador antes e domínio depois
 *   ("fulano [at] empresa.com", "fulano (arroba) email", "at … dot com", "-at-") e "arroba … ponto …".
 *   Marcador solto ("[at] 50% off", "(at)") e domínio isolado (gmail.com, uol.com.br) NÃO são dado pessoal e passam.
 * Telefone: só a forma de celular/fixo brasileiro (DDD válido), nunca "N dígitos": IDs de campanha, anúncio,
 *   pedido e SKU, CNPJ e datas passam. Celular = DDD + 9 + 8 dígitos (com ou sem formatação, com ou sem 55/0);
 *   fixo = DDD + [2-5] + 7 dígitos, só se formatado ou com 55. Janelas sobre grupos de dígitos acham o telefone
 *   mesmo colado a outros números ("id 2026-11-30 47 99999 0000").
 * Limites que continuam: nome sozinho; fixo ou número sem DDD sem formatação; domínio de e-mail colado sem marcador
 *   (joaoempresa.com.br); ID de 11 dígitos idêntico a celular (descartado); frase em inglês "x at loja.com" (descartada).
 */
const DDD = new Set('11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99'.split(' '));
const DOT = String.raw`(?:\.|\s*[\[({<]?\s*(?:dot|ponto)\s*[\])}>]?\s*)`;
const TLD = 'com|net|org|edu|gov|info|biz|br|io|co|me|app|dev|pt|ar|cl|mx|us|uk|eu|ai|xyz|online|site|store|shop';
const DOT_BRACKETED = String.raw`\s*[\[({<]\s*(?:dot|ponto)\s*[\])}>]\s*`; // "[dot]", "(ponto)"
// Marcador entre colchetes só conta como e-mail com identificador antes e domínio depois ("fulano [at] empresa.com", "fulano (at) email"):
// domínio SEM ponto tem letra e termina o valor, ou vem seguido de pontuação (hífen não conta: "meia-noite" é uma palavra).
// "[at] 50% off", "use (at) para marcar" e "(at)" sozinho passam.
const AT_BRACKET = new RegExp(String.raw`[a-z0-9][a-z0-9._-]*\s*[\[({<]\s*(?:at|arroba)\s*[\])}>]\s*[a-z][a-z0-9-]*(?:(?:\.|${DOT_BRACKETED})[a-z0-9-]+)*(?=\s*$|\s*[^\sa-z0-9-])`);
// Domínio com ponto ("empresa.com", "empresa [dot] com", "empresa ponto com") é evidência suficiente: detectado mesmo com texto depois.
// "ponto"/"dot" sem colchetes só vale seguido de um TLD ("no ponto de venda" não é domínio).
const AT_BRACKET_DOTTED = new RegExp(String.raw`[a-z0-9][a-z0-9._-]*\s*[\[({<]\s*(?:at|arroba)\s*[\])}>]\s*[a-z0-9-]*[a-z][a-z0-9-]*(?:(?:\.|${DOT_BRACKETED})[a-z0-9-]+)*(?:\.[a-z]{2,}|${DOT_BRACKETED}[a-z]{2,}|\s+(?:dot|ponto)\s+(?:${TLD})(?![a-z0-9]))`);
const AT_ARROBA = new RegExp(String.raw`(?:^|[\s._-])arroba[\s._-]+[a-z0-9-]+(?:${DOT}[a-z0-9-]+)+`); // joao arroba empresa ponto com
const AT_WORD = new RegExp(String.raw`[a-z0-9._-]{2,}\s+at\s+[a-z0-9-]+(?:${DOT}[a-z0-9-]+)*${DOT}(?:${TLD})(?![a-z0-9])`); // joao at empresa dot com
const AT_SEP = new RegExp(String.raw`[a-z0-9]+[._-](?:at|arroba)[._-][a-z0-9]+(?:[._-](?:dot|ponto|${TLD})){1,3}$`); // joao-at-empresa-com
const DIGIT_WORDS = /(?:(?:^|[^a-z])(?:zero|um|dois|tres|quatro|cinco|seis|sete|oito|nove)(?![a-z])[\s._-]*){7,}/; // dígitos por extenso

/** Decodifica %xx sem lançar erro: se o texto todo for inválido, decodifica só as sequências válidas e mantém as demais */
function safeDecode(v: string): string {
  try { return decodeURIComponent(v); } catch { /* "%" solto ou UTF-8 inválido */ }
  return v.replace(/(?:%[0-9a-f]{2})+/gi, (seq) => { try { return decodeURIComponent(seq); } catch { return seq; } });
}

/** Forma comparável: decodifica %xx e &#64;, NFKC (largura total vira ASCII), tira acentos e caracteres invisíveis, minúsculas, 200 caracteres */
function fold(raw: string): string {
  let v = raw.slice(0, 600);
  for (let i = 0; i < 2; i++) {
    v = safeDecode(v);
    v = v.replace(/&#(x?)([0-9a-f]{1,6});/gi, (m, h: string, n: string) => { try { return String.fromCodePoint(parseInt(n, h ? 16 : 10)); } catch { return m; } });
  }
  return v.normalize('NFKC').normalize('NFD').replace(/[\p{M}\p{Cf}]/gu, '').toLowerCase().slice(0, 200);
}

/** d = só dígitos; formatted = o número veio com separadores ou em grupos (ex.: "(47) 99999-0000") */
function brPhone(d: string, formatted: boolean): boolean {
  let n = d;
  let had55 = false;
  if (n.startsWith('55') && (n.length === 12 || n.length === 13)) { n = n.slice(2); had55 = true; }
  else if (/^0[1-9]/.test(n) && (n.length === 11 || n.length === 12)) n = n.slice(1); // 0 + DDD
  const mobile = n.length === 11 && DDD.has(n.slice(0, 2)) && n[2] === '9';
  const landline = n.length === 10 && DDD.has(n.slice(0, 2)) && /[2-5]/.test(n[2]);
  return mobile || ((formatted || had55) && landline);
}

function hasPhone(v: string): boolean {
  for (const m of v.matchAll(/\+?\(?\d(?:[\s().\-/_]{0,3}\d)+/g)) {
    const groups = m[0].split(/\D+/).filter(Boolean).slice(0, 12);
    for (let i = 0; i < groups.length; i++) {
      let d = '';
      for (let j = i; j < groups.length; j++) {
        d += groups[j];
        if (d.length > 13) break;
        if (brPhone(d, j > i)) return true;
      }
    }
    if (/(^|\D)9\d{4}[\s.\-]\d{4}(\D|$)/.test(m[0])) return true; // 9xxxx-xxxx sem DDD
  }
  return false;
}

export function looksPersonal(raw: string): boolean {
  const v = fold(raw);
  return v.includes('@') || AT_BRACKET.test(v) || AT_BRACKET_DOTTED.test(v) || AT_ARROBA.test(v) || AT_WORD.test(v) || AT_SEP.test(v) || hasPhone(v) || DIGIT_WORDS.test(v);
}
