import { test, expect, type Page } from '@playwright/test';
import { classify, externalReferrerHost } from '../src/lib/attribution';
import { looksPersonal as guardLooksPersonal } from '../src/lib/privacy-guard';
import { looksPersonal as siteLooksPersonal } from '../src/content/site';

// Origem do visitante (src/lib/attribution.ts): captura, classificação, primeira/última origem e proteção contra sobrescrita.
// Cada teste usa um contexto novo, então o sessionStorage parte vazio.
// A origem exige aceite de marketing: estes testes partem com ele dado (o aceite é testado em attribution-consent.spec.ts).
test.use({ storageState: 'tests/consent-marketing.json' });

const KEY = 'gp-attr-v1';
type T = Record<string, string>;
const read = (page: Page) => page.evaluate((k) => JSON.parse(sessionStorage.getItem(k) || 'null') as { first: T; last: T } | null, KEY);

test.describe('captura e classificação', () => {
  test('UTMs completos + gclid: tráfego pago, normalizado', async ({ page }) => {
    await page.goto('/?utm_source=Google&utm_medium=CPC&utm_campaign=Backdrop%20PRO&utm_content=Anuncio-A&utm_term=backdrop+retratil&gclid=Cj0KCQ_abc-123');
    const a = (await read(page))!;
    expect(a.first).toMatchObject({ channel: 'paid', source: 'google', medium: 'cpc', campaign: 'backdrop pro', content: 'anuncio-a', referrer: '' });
    expect(a.first).not.toHaveProperty('term'); // utm_term e gclid não são gravados (minimização)
    expect(a.first).not.toHaveProperty('gclid');
    expect(a.first).not.toHaveProperty('landing');
    expect(a.last).toMatchObject({ channel: 'paid', campaign: 'backdrop pro' });
  });

  for (const [param, value] of [['fbclid', 'IwAR0abc'], ['msclkid', 'abc123def']] as const) {
    test(`${param} sem UTM: tráfego pago (o valor não é gravado)`, async ({ page }) => {
      await page.goto(`/?${param}=${value}`);
      const a = (await read(page))!;
      expect(a.first.channel).toBe('paid');
      expect(a.first).not.toHaveProperty(param);
    });
  }

  const cases: { name: string; url: string; referer?: string; channel: string; referrer?: string }[] = [
    { name: 'utm_medium=organic', url: '/?utm_source=google&utm_medium=organic', channel: 'organic' },
    { name: 'utm_medium=social', url: '/?utm_source=instagram&utm_medium=social', channel: 'social' },
    { name: 'utm_medium=referral', url: '/?utm_source=parceiro&utm_medium=referral', channel: 'referral' },
    { name: 'utm_medium=email vira "other"', url: '/?utm_source=news&utm_medium=email', channel: 'other' },
    { name: 'UTM sem medium e sem referrer vira "other"', url: '/?utm_source=qr-fachada', channel: 'other' },
    { name: 'buscador sem parâmetros: orgânico', url: '/', referer: 'https://www.google.com.br/search?q=backdrop', channel: 'organic', referrer: 'google.com.br' },
    { name: 'rede social sem parâmetros: social', url: '/', referer: 'https://l.instagram.com/?u=https%3A%2F%2Fgrupopro.art.br', channel: 'social', referrer: 'l.instagram.com' },
    { name: 'outro site: referral', url: '/', referer: 'https://www.parceiro.com.br/pagina?id=1', channel: 'referral', referrer: 'parceiro.com.br' },
    { name: 'sem referrer e sem parâmetros: direto', url: '/', channel: 'direct' },
    { name: 'referrer do próprio domínio é ignorado: direto', url: '/', referer: 'https://grupopro.art.br/valores/', channel: 'direct' },
  ];
  for (const c of cases) {
    test(c.name, async ({ page }) => {
      await page.goto(c.url, c.referer ? { referer: c.referer } : undefined);
      const a = (await read(page))!;
      expect(a.first.channel).toBe(c.channel);
      expect(a.first.referrer).toBe(c.referrer ?? '');
    });
  }

  test('pago prevalece sobre referrer de buscador', async ({ page }) => {
    await page.goto('/?gclid=abc123', { referer: 'https://www.google.com/' });
    expect((await read(page))!.first.channel).toBe('paid');
  });
});

test.describe('normalização e privacidade', () => {
  test('limita tamanho, descarta e-mail e não guarda query string, hash nem URL completa', async ({ page }) => {
    const long = 'x'.repeat(300);
    await page.goto(`/?utm_source=${long}&utm_medium=cpc&utm_campaign=fulano@email.com&utm_content=%0A%20%20Teste%20%20Espa%C3%A7o%20&gclid=${'A'.repeat(500)}&nome=Maria&telefone=47999990000#contato`, {
      referer: 'https://www.google.com/search?q=meu+nome+completo&email=a@b.com',
    });
    const raw = await page.evaluate((k) => sessionStorage.getItem(k)!, KEY);
    const a = JSON.parse(raw) as { first: T };
    expect(a.first.source).toHaveLength(80);
    expect(a.first.campaign).toBe(''); // continha "@"
    expect(a.first.content).toBe('teste espaço');
    expect(a.first.channel).toBe('paid'); // o gclid (500 caracteres) classificou, mas não foi gravado
    expect(a.first).not.toHaveProperty('gclid');
    expect(a.first.referrer).toBe('google.com');
    expect(a.first).not.toHaveProperty('landing');
    for (const proibido of ['Maria', '47999990000', 'search', '@', 'http', '?', '#contato']) expect(raw).not.toContain(proibido);
  });

  test('gclid com caracteres inválidos é descartado: não classifica como pago e não é gravado', async ({ page }) => {
    await page.goto('/?gclid=abc%20%3Cscript%3E');
    const a = (await read(page))!;
    expect(a.first.channel).toBe('direct');
    expect(a.first).not.toHaveProperty('gclid');
  });

  test('conteúdo inválido no sessionStorage é ignorado e substituído', async ({ page }) => {
    await page.addInitScript((k) => { sessionStorage.setItem(k, '{"first":{"channel":"hack"},"last":1}'); }, KEY);
    await page.goto('/?utm_source=a&utm_medium=cpc');
    expect((await read(page))!.first.channel).toBe('paid');
  });
});

test.describe('primeira e última origem', () => {
  test('visita direta é a primeira origem; nova origem identificável só atualiza a última', async ({ page }) => {
    await page.goto('/');
    await page.goto('/?utm_source=google&utm_medium=cpc&utm_campaign=c1');
    const a = (await read(page))!;
    expect(a.first.channel).toBe('direct');
    expect(a.last).toMatchObject({ channel: 'paid', campaign: 'c1' });
  });

  test('primeira origem é preservada quando chega uma segunda campanha', async ({ page }) => {
    await page.goto('/?utm_source=google&utm_medium=cpc&utm_campaign=c1');
    await page.goto('/?utm_source=instagram&utm_medium=social&utm_campaign=c2');
    const a = (await read(page))!;
    expect(a.first).toMatchObject({ channel: 'paid', campaign: 'c1' });
    expect(a.last).toMatchObject({ channel: 'social', campaign: 'c2' });
  });

  test('visita direta posterior não apaga a última origem', async ({ page }) => {
    await page.goto('/?utm_source=google&utm_medium=cpc&utm_campaign=c1');
    await page.goto('/');
    const a = (await read(page))!;
    expect(a.first.campaign).toBe('c1');
    expect(a.last).toMatchObject({ channel: 'paid', campaign: 'c1' });
  });
});

test.describe('proteção contra sobrescrita', () => {
  test('navegar de / para /valores/ pelo link interno mantém a origem', async ({ page }) => {
    await page.goto('/?utm_source=google&utm_medium=cpc&utm_campaign=c1');
    const antes = await read(page);
    await page.locator('a[href^="/valores/"]:visible').first().click(); // no mobile o CTA do header fica no menu fechado; vale o do hero
    await expect(page).toHaveURL(/\/valores\/(#[\w-]+)?$/);
    expect(await read(page)).toEqual(antes);
  });

  test('entrar direto por /valores/ com UTM também registra a origem', async ({ page }) => {
    await page.goto('/valores/?utm_source=meta&utm_medium=paid-social&utm_campaign=c3');
    const a = (await read(page))!;
    expect(a.first).toMatchObject({ channel: 'paid', source: 'meta', campaign: 'c3' });
    expect(a.first).not.toHaveProperty('landing'); // a página de entrada não é mais gravada
  });

  test('recarregar a página não cria nova origem nem altera o registro', async ({ page }) => {
    await page.goto('/?utm_source=google&utm_medium=cpc&utm_campaign=c1');
    const antes = await read(page);
    await page.reload();
    expect(await read(page)).toEqual(antes);
  });

  test('referrer interno em visita sem parâmetros não sobrescreve a última origem', async ({ page }) => {
    await page.goto('/?utm_source=google&utm_medium=cpc&utm_campaign=c1');
    await page.goto('/valores/', { referer: 'http://127.0.0.1:5173/' });
    expect((await read(page))!.last).toMatchObject({ channel: 'paid', campaign: 'c1' });
  });
});

test('a captura não dispara requisições de terceiros nem eventos', async ({ page }) => {
  const externas: string[] = [];
  page.on('request', (r) => { if (!/127\.0\.0\.1|localhost|^data:|^blob:/.test(r.url())) externas.push(r.url()); });
  await page.goto('/?utm_source=google&utm_medium=cpc&gclid=abc123');
  await page.waitForLoadState('networkidle');
  expect(externas).toEqual([]);
});

// Referrers: só hosts de busca de fato são "organic"; serviços do Google/Yahoo/Yandex que não são busca são "referral" (sem browser)
const canal = (referrer: string, extra: { gclid?: string } = {}) => classify({
  source: '', medium: '', campaign: '', content: '', term: '', gclid: extra.gclid ?? '', fbclid: '', msclkid: '',
  referrerHost: externalReferrerHost(referrer, 'grupopro.art.br'),
});

test.describe('referrers: busca, social e demais serviços (hosts)', () => {
  const organic = [
    'https://www.google.com/', 'https://www.google.com.br/search?q=backdrop', 'https://google.co.uk/', 'https://www.google.de/',
    'https://www.bing.com/', 'https://cn.bing.com/', 'https://duckduckgo.com/', 'https://html.duckduckgo.com/', 'https://search.yahoo.com/',
    'https://br.search.yahoo.com/', 'https://search.brave.com/', 'https://yandex.ru/', 'android-app://com.google.android.googlequicksearchbox',
  ];
  for (const r of organic) test(`organic: ${r}`, () => expect(canal(r)).toBe('organic'));

  const referral = [
    'https://mail.google.com/mail/u/0/', 'https://accounts.google.com/', 'https://adservice.google.com/', 'https://news.google.com/',
    'https://translate.google.com/', 'https://mail.yahoo.com/', 'https://www.yahoo.com/', 'https://mail.yandex.com/',
    'android-app://com.google.android.gm', 'https://google.com.evil.com/', 'https://notgoogle.com/', 'https://t.me/x',
  ];
  for (const r of referral) test(`referral: ${r}`, () => expect(canal(r)).toBe('referral'));

  const social = ['https://www.youtube.com/watch', 'android-app://com.google.android.youtube', 'https://l.instagram.com/?u=x', 'https://m.facebook.com/'];
  for (const r of social) test(`social: ${r}`, () => expect(canal(r)).toBe('social'));

  test('gclid prevalece sobre qualquer referrer do Google', () => {
    for (const r of ['https://www.google.com/', 'https://mail.google.com/', 'https://adservice.google.com/']) expect(canal(r, { gclid: 'abc123' })).toBe('paid');
  });

  test('Yahoo: só os hosts de busca do Yahoo são organic; sufixos forjados e o webmail são referral', () => {
    expect(canal('https://search.yahoo.com/')).toBe('organic');
    expect(canal('https://br.search.yahoo.com/')).toBe('organic');
    expect(canal('https://search.yahoo.co.jp/')).toBe('organic');
    expect(canal('https://search.yahoo.com.evil/')).toBe('referral');
    expect(canal('https://mail.yahoo.com/')).toBe('referral');
    // variações forjadas com o mesmo prefixo também não são busca
    for (const r of ['https://search.yahoo.com.evil.com/', 'https://search.yahoo.co.jp.evil/', 'https://evil.search.yahoo.com.br.evil/']) expect(canal(r), r).toBe('referral');
  });

  test('o próprio site e seus subdomínios continuam sendo tratados como direto (comportamento inalterado)', () => {
    for (const r of ['https://grupopro.art.br/valores/', 'https://www.grupopro.art.br/', 'https://backdrop.grupopro.art.br/']) expect(canal(r)).toBe('direct');
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Lote 1: minimização e proteção de dados pessoais na captura (o que é GRAVADO no sessionStorage)
// ---------------------------------------------------------------------------------------------------------------
const PERSISTIDOS = ['campaign', 'channel', 'content', 'medium', 'referrer', 'source', 'ts'];
const rawStorage = (page: Page) => page.evaluate((k) => sessionStorage.getItem(k) ?? '', KEY);
const chaves = (t: T) => Object.keys(t).sort();

test.describe('módulo neutro de proteção', () => {
  test('site.ts reexporta a mesma função de privacy-guard.ts (uma única implementação)', () => {
    expect(siteLooksPersonal).toBe(guardLooksPersonal);
  });
});

test.describe('captura: e-mail, telefone e nome junto de dado pessoal não são gravados', () => {
  // [parâmetro, valor]: cada caso roda em uma sessão nova, com utm_medium=cpc para o canal continuar "paid"
  const rejeitados: [string, string][] = [
    // 1) e-mail literal
    ['campaign', 'fulano@empresa.com'], ['source', 'maria@gmail.com'], ['content', 'a.b@c.com.br'],
    // 2) e-mail ofuscado reconhecido pela proteção
    ['campaign', 'fulano [at] empresa.com'], ['content', 'josé (arroba) empresa ponto com ligue'], ['source', 'ana at gmail dot com'], ['campaign', 'joao-at-empresa-com'],
    // 3) telefone brasileiro
    ['campaign', '47999990000'], ['content', '(47) 99999-0000'], ['source', '+55 47 99999-0000'], ['campaign', '47/99999/0000'], ['content', '99999-0000'],
    // 4) nome ou dado pessoal detectado no mesmo valor
    ['source', 'João Silva (47) 99999-0000'], ['campaign', 'Maria 47999990000 urgente'], ['content', 'contato maria [at] empresa.com'],
  ];
  for (const [param, valor] of rejeitados) {
    test(`utm_${param}=${valor}: valor rejeitado, nada é gravado`, async ({ page }) => {
      await page.goto(`/?utm_medium=cpc&utm_${param}=${encodeURIComponent(valor)}`);
      const a = (await read(page))!;
      expect(a.first[param], 'campo rejeitado fica vazio').toBe('');
      expect(a.first.channel).toBe('paid');
      const raw = await rawStorage(page);
      for (const trecho of valor.toLowerCase().split(/[\s()+]+/).filter((p) => p.length >= 4)) expect(raw, trecho).not.toContain(trecho);
    });
  }

  test('rejeitar o valor não apaga o fato de a visita ter vindo de um link de campanha (canal "other", como antes)', async ({ page }) => {
    await page.goto('/?utm_campaign=47999990000');
    const a = (await read(page))!;
    expect(a.first.channel).toBe('other');
    expect(a.first.campaign).toBe('');
  });

  test('um valor pessoal não contamina os outros campos válidos', async ({ page }) => {
    await page.goto('/?utm_source=Google&utm_medium=cpc&utm_campaign=fulano%40empresa.com&utm_content=anuncio-a');
    expect((await read(page))!.first).toMatchObject({ source: 'google', medium: 'cpc', campaign: '', content: 'anuncio-a' });
  });
});

test.describe('captura: campanhas, fontes e identificadores legítimos são preservados', () => {
  test('fontes, campanhas e anúncios comerciais comuns (inclusive domínios de provedor como fonte)', async ({ page }) => {
    await page.goto('/?utm_source=gmail.com&utm_medium=email&utm_campaign=black-friday-2026&utm_content=pro-375');
    expect((await read(page))!.first).toMatchObject({ channel: 'other', source: 'gmail.com', medium: 'email', campaign: 'black-friday-2026', content: 'pro-375' });
  });

  for (const [campanha, conteudo] of [['promo-2025-2026', 'anuncio-a'], ['2026-11-30', 'v2'], ['campanha_12_2026', 'backdrop-pro'], ['6489231705', '120210000000'], ['120210000000123456', '12021000000012345']]) {
    test(`campanha ${campanha} / conteúdo ${conteudo} continuam gravados`, async ({ page }) => {
      await page.goto(`/?utm_source=google&utm_medium=cpc&utm_campaign=${campanha}&utm_content=${conteudo}`);
      expect((await read(page))!.first).toMatchObject({ channel: 'paid', source: 'google', medium: 'cpc', campaign: campanha, content: conteudo });
    });
  }

  for (const param of ['gclid', 'fbclid', 'msclkid']) {
    test(`${param} numérico continua classificando como paid`, async ({ page }) => {
      await page.goto(`/?${param}=123456789012345`);
      expect((await read(page))!.first.channel).toBe('paid');
    });
  }

  test('gclid com referrer de buscador continua paid', async ({ page }) => {
    await page.goto('/?gclid=Cj0KCQabc123', { referer: 'https://www.google.com/' });
    expect((await read(page))!.first.channel).toBe('paid');
  });
});

test.describe('persistência: o que aparece (e o que não aparece) no objeto gravado', () => {
  test('gclid, fbclid, msclkid, utm_term e landing nunca aparecem no sessionStorage', async ({ page }) => {
    await page.goto('/?utm_source=google&utm_medium=cpc&utm_campaign=c1&utm_content=a&utm_term=consulta+meu+nome&gclid=Cj0KCQSEGREDO1&fbclid=IwAR0SEGREDO2&msclkid=SEGREDO3');
    const a = (await read(page))!;
    expect(chaves(a.first)).toEqual(PERSISTIDOS);
    expect(chaves(a.last)).toEqual(PERSISTIDOS);
    const raw = await rawStorage(page);
    for (const proibido of ['SEGREDO', 'consulta', 'nome', 'gclid', 'fbclid', 'msclkid', '"term"', '"landing"']) expect(raw, proibido).not.toContain(proibido);
    expect(a.first.channel).toBe('paid');
  });

  test('landing não é gravado em /valores/ nem na 404, mesmo com caminho/URL comprometedor', async ({ page }) => {
    await page.goto('/valores/?utm_source=a&utm_medium=cpc');
    expect(await rawStorage(page)).not.toContain('valores');
    expect(chaves((await read(page))!.first)).toEqual(PERSISTIDOS);
  });

  test('a 404 também não grava landing', async ({ page }) => {
    await page.goto('/404.html?utm_source=a&utm_medium=cpc');
    const a = (await read(page))!;
    expect(chaves(a.first)).toEqual(PERSISTIDOS);
    expect(a.first.source).toBe('a');
  });
});

test.describe('leitura: dados antigos no sessionStorage são sanitizados', () => {
  const legado = {
    first: { channel: 'paid', source: 'google', medium: 'cpc', campaign: '47999990000', content: 'anuncio-a', term: 'consulta meu nome', gclid: 'Cj0KCQLEGADO1', fbclid: 'IwARLEGADO2', msclkid: 'LEGADO3', referrer: 'google.com', landing: '/qualquer/maria.silva@empresa.com', ts: '2026-12-01T00:00:00.000Z' },
    last: { channel: 'social', source: 'maria silva (47) 99999-0000', medium: 'social', campaign: 'c2', content: 'fulano [at] empresa.com', term: 'x', gclid: '', fbclid: '', msclkid: '', referrer: 'l.instagram.com', landing: '/', ts: '2026-12-01T01:00:00.000Z' },
  };

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem(k)) sessionStorage.setItem(k, v); }, [KEY, JSON.stringify(legado)] as const);
  });

  test('ao ler, remove campos obsoletos e rejeita valores pessoais, e regrava o storage já limpo', async ({ page }) => {
    await page.goto('/');
    const a = (await read(page))!;
    expect(chaves(a.first)).toEqual(PERSISTIDOS);
    expect(chaves(a.last)).toEqual(PERSISTIDOS);
    expect(a.first).toMatchObject({ channel: 'paid', source: 'google', medium: 'cpc', campaign: '', content: 'anuncio-a', referrer: 'google.com' });
    expect(a.last).toMatchObject({ channel: 'social', source: '', medium: 'social', campaign: 'c2', content: '', referrer: 'l.instagram.com' });
    const raw = await rawStorage(page);
    for (const proibido of ['LEGADO', 'consulta', 'maria', '47999990000', '99999', 'empresa', '"landing"', '"term"', 'gclid']) expect(raw, proibido).not.toContain(proibido);
  });

  test('a referência do WhatsApp sai limpa e first/last touch seguem funcionando sobre dados antigos', async ({ page }) => {
    await page.goto('/');
    const href = await page.locator('[data-contact] a[href^="https://wa.me/"]').getAttribute('href');
    const t = decodeURIComponent(new URL(href!).searchParams.get('text')!);
    expect(t.endsWith('Ref: gp1|L=social,,social,c2,|F=paid|P=')).toBe(true);
    await page.goto('/?utm_source=instagram&utm_medium=social&utm_campaign=c9');
    const a = (await read(page))!;
    expect(a.first).toMatchObject({ channel: 'paid', source: 'google', campaign: '' }); // primeira origem preservada
    expect(a.last).toMatchObject({ channel: 'social', source: 'instagram', campaign: 'c9' }); // última atualizada
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Referrer: o hostname só é gravado se não tiver padrão evidente de e-mail ou telefone (a classificação não muda)
// ---------------------------------------------------------------------------------------------------------------
test.describe('referrer: hostname com e-mail ou telefone não é gravado', () => {
  const hostsPessoais = [
    'https://11999990000.exemplo.com/', 'https://47-99999-0000.exemplo.com/', 'https://5547999990000.exemplo.com/',
    'https://maria-silva-47999990000.exemplo.com/', 'https://joao-at-empresa.com/', 'https://joao-arroba-empresa-ponto-com.exemplo.net/',
  ];
  for (const ref of hostsPessoais) {
    test(`captura: ${new URL(ref).hostname} não é gravado, e o canal segue "referral"`, async ({ page }) => {
      await page.goto('/', { referer: ref });
      const a = (await read(page))!;
      expect(a.first.referrer).toBe('');
      expect(a.last.referrer).toBe('');
      expect(a.first.channel).toBe('referral'); // a classificação usa o host original: não muda
      expect(await rawStorage(page)).not.toContain(new URL(ref).hostname.split('.')[0]);
    });
  }

  test('classificação inalterada: o mesmo host pessoal continua "referral" (e "paid" com gclid)', async ({ page }) => {
    expect(canal('https://11999990000.exemplo.com/')).toBe('referral');
    expect(canal('https://joao-at-empresa.com/')).toBe('referral');
    expect(canal('https://11999990000.exemplo.com/', { gclid: 'abc123' })).toBe('paid');
    await page.goto('/?gclid=abc123', { referer: 'https://47-99999-0000.exemplo.com/' });
    const a = (await read(page))!;
    expect(a.first.channel).toBe('paid');
    expect(a.first.referrer).toBe('');
  });

  const hostsLegitimos: [string, string][] = [
    ['https://www.google.com/search?q=x', 'google.com'], ['https://l.instagram.com/?u=x', 'l.instagram.com'], ['https://m.facebook.com/', 'm.facebook.com'],
    ['https://orf.at/', 'orf.at'], ['https://cdn-6489231705.example.com/', 'cdn-6489231705.example.com'], ['https://web1.example.com/', 'web1.example.com'],
    ['https://parceiro-2026-2027.com.br/', 'parceiro-2026-2027.com.br'], ['https://search.yahoo.com/', 'search.yahoo.com'],
  ];
  for (const [ref, esperado] of hostsLegitimos) {
    test(`captura: referrer legítimo ${esperado} é preservado`, async ({ page }) => {
      await page.goto('/', { referer: ref });
      expect((await read(page))!.first.referrer).toBe(esperado);
    });
  }

  test('hosts legítimos (incluindo apps Android, IPs e domínios com números) não são tratados como pessoais', () => {
    const hosts = [
      'google.com', 'l.instagram.com', 'm.facebook.com', 't.co', 'lnkd.in', 'web.whatsapp.com', 'search.yahoo.com', 'br.search.yahoo.com', 'duckduckgo.com',
      'orf.at', 'derstandard.at', 'web1.example.com', 'cdn-6489231705.example.com', 'a1b2c3d4e5f6.example.com', '192.168.100.123', '200.201.202.203', '10.0.0.1',
      'xn--e1afmkfd.xn--p1ai', 'um-dois-tres.example.com', 'parceiro-2026-2027.com.br', 'app.grupo-123.com', 'm.youtube.com', 'news.google.com',
      'com.google.android.gm', 'com.facebook.katana', 'com.google.android.googlequicksearchbox',
    ];
    for (const h of hosts) expect(guardLooksPersonal(h), h).toBe(false);
  });

  test('limitação conhecida: hosts como arroba.com.br e shop.at.example.com lembram e-mail ofuscado e não são gravados (o canal continua referral)', async ({ page }) => {
    for (const h of ['arroba.com.br', 'shop.at.example.com']) {
      expect(guardLooksPersonal(h), h).toBe(true);
      expect(canal(`https://${h}/`), h).toBe('referral');
    }
    await page.goto('/', { referer: 'https://arroba.com.br/' });
    const a = (await read(page))!;
    expect(a.first).toMatchObject({ channel: 'referral', referrer: '' });
  });

  test('first e last touch seguem funcionando com referrer não gravado', async ({ page }) => {
    await page.goto('/', { referer: 'https://11999990000.exemplo.com/' });
    await page.goto('/?utm_source=instagram&utm_medium=social&utm_campaign=c9');
    const a = (await read(page))!;
    expect(a.first).toMatchObject({ channel: 'referral', referrer: '' }); // primeira origem preservada
    expect(a.last).toMatchObject({ channel: 'social', source: 'instagram', campaign: 'c9' }); // última atualizada
  });

  test.describe('leitura do sessionStorage', () => {
    const toque = (referrer: string, extra: Record<string, string> = {}) => ({ channel: 'referral', source: '', medium: '', campaign: '', content: '', referrer, ts: '2026-12-01T00:00:00.000Z', ...extra });
    test.beforeEach(async ({ page }) => {
      const dados = { first: toque('11999990000.exemplo.com'), last: toque('joao-at-empresa.com', { channel: 'social' }) };
      await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem(k)) sessionStorage.setItem(k, v); }, [KEY, JSON.stringify(dados)] as const);
    });

    test('dados antigos com hostname pessoal são sanitizados ao ler e regravados limpos', async ({ page }) => {
      await page.goto('/');
      const a = (await read(page))!;
      expect(a.first).toMatchObject({ channel: 'referral', referrer: '' });
      expect(a.last).toMatchObject({ channel: 'social', referrer: '' });
      const raw = await rawStorage(page);
      expect(raw).not.toContain('11999990000');
      expect(raw).not.toContain('joao-at-empresa');
    });
  });

  test.describe('leitura: referrer legítimo é mantido', () => {
    test.beforeEach(async ({ page }) => {
      const t = { channel: 'social', source: '', medium: '', campaign: '', content: '', referrer: 'l.instagram.com', ts: '2026-12-01T00:00:00.000Z' };
      await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem(k)) sessionStorage.setItem(k, v); }, [KEY, JSON.stringify({ first: t, last: t })] as const);
    });
    test('l.instagram.com continua gravado depois da leitura', async ({ page }) => {
      await page.goto('/');
      const a = (await read(page))!;
      expect(a.first.referrer).toBe('l.instagram.com');
      expect(a.last.referrer).toBe('l.instagram.com');
    });
  });
});
