import { test, expect, type Page } from '@playwright/test';
import { buildRef, looksPersonal, refToken, waLink } from '../src/content/site';
import type { Attribution, Touch } from '../src/lib/attribution';

// Referência de rastreamento na mensagem do WhatsApp (waLink em src/content/site.ts):
//   Ref: gp1|L=<canal>,<fonte>,<meio>,<campanha>,<conteúdo>|F=<canal da 1ª origem>|P=<produto>
// A referência exige aceite de marketing: estes testes partem com ele dado (ver attribution-consent.spec.ts).
test.use({ storageState: 'tests/consent-marketing.json' });

const REF_RE = /^Ref: gp1\|L=(paid|organic|social|referral|direct|other),([a-z0-9._-]*),([a-z0-9._-]*),([a-z0-9._-]*),([a-z0-9._-]*)\|F=(paid|organic|social|referral|direct|other)\|P=([a-z0-9._-]*)$/;
const UTM = '/?utm_source=Google&utm_medium=CPC&utm_campaign=Backdrop%20PRO&utm_content=Anuncio-A&utm_term=segredo&gclid=Cj0KCQ_abc';

const textOf = (href: string | null) => decodeURIComponent(new URL(href!).searchParams.get('text')!);
/** separa a mensagem original da referência (sempre a última linha, após uma linha em branco) */
const split = (t: string) => {
  const i = t.lastIndexOf('\n\nRef: ');
  return { msg: t.slice(0, i), ref: t.slice(i + 2) };
};
const hrefs = (page: Page, sel: string) => page.locator(sel).evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href') ?? ''));

const touch = (o: Partial<Touch>): Touch => ({
  channel: 'direct', source: '', medium: '', campaign: '', content: '', referrer: '', ts: '', ...o,
});

test.describe('referência: construção (sem navegador)', () => {
  test('sem origem registrada nada é acrescentado: a URL é a de antes', () => {
    // em Node não há sessionStorage nem origem registrada
    const msg = 'Olá! Vim pelo site e gostaria de um orçamento.';
    expect(waLink(msg, { produto: 'backdrop' })).toBe(`https://wa.me/5547992911559?text=${encodeURIComponent(msg)}`);
  });

  test('vírgulas, pipes, "=", espaços, acentos e quebras de linha não vazam para a estrutura', () => {
    const a: Attribution = {
      first: touch({ channel: 'organic' }),
      last: touch({ channel: 'paid', source: 'goo,gle', medium: 'c|pc', campaign: 'Promoção = Verão\n2026', content: 'a b,c|d=e' }),
    };
    const ref = buildRef(a, 'Backdrop, PRO | 300');
    expect(ref).toMatch(REF_RE);
    expect(ref).toBe('Ref: gp1|L=paid,goo-gle,c-pc,promocao-verao-2026,a-b-c-d-e|F=organic|P=backdrop-pro-300');
    expect(ref.split('|')).toHaveLength(4); // gp1, L, F, P
  });

  test('refToken: normaliza e limita', () => {
    expect(refToken('Impressão digital', 32)).toBe('impressao-digital');
    expect(refToken('  --Olá,, Mundo!--  ', 32)).toBe('ola-mundo');
    expect(refToken('x'.repeat(100), 20)).toHaveLength(20);
    expect(refToken('a@b.com', 32)).toBe(''); // e-mail: descartado por inteiro, não mascarado
  });

  test('e-mail e telefone em qualquer formato evidente: valor descartado por inteiro', () => {
    const pessoais = [
      'fulano@email.com', 'Fulano.Silva@Gmail.com', 'maria silva fulano@email.com', 'fulano＠email.com', // @ comum e de largura total
      'fulano [at] email.com', 'fulano (at) email', 'fulano at email dot com', 'fulano at email.com.br',
      '47999990000', '(47) 99999-0000', '(47)99999-0000', '+55 47 99999-0000', '+5547999990000', '47 99999 0000', '47.99999.0000',
      '99999-0000', '4799999-0000', 'joao silva 47999990000', 'maria-silva-47-99999-0000',
      '４７９９９９９００００', // 11 dígitos de largura total
    ];
    for (const v of pessoais) expect(looksPersonal(v), v).toBe(true);
    for (const v of pessoais) expect(refToken(v, 80), v).toBe('');
  });

  test('valores legítimos de campanha continuam intactos (sem falso positivo em datas, anos e modelos)', () => {
    const legitimos: [string, string][] = [
      ['google', 'google'], ['CPC', 'cpc'], ['Anuncio-A', 'anuncio-a'], ['Backdrop PRO', 'backdrop-pro'], ['pro-375', 'pro-375'],
      ['black-friday-2026', 'black-friday-2026'], ['2026-11-30', '2026-11-30'], ['20261130', '20261130'],
      ['promo-2025-2026', 'promo-2025-2026'], ['campanha_12_2026', 'campanha_12_2026'], ['Maria', 'maria'], ['qr-fachada', 'qr-fachada'],
    ];
    for (const [entrada, esperado] of legitimos) expect(refToken(entrada, 80), entrada).toBe(esperado);
  });

  test('e-mails com Unicode e ofuscados: acentos, largura total, arroba/ponto, separadores, %40 e entidades', () => {
    const emails = [
      'josé [at] empresa.com', 'josé[at]empresa.com', 'andré (at) empresa.com', 'josé at empresa.com.br', 'zé at empresa dot com', 'joão.pé [at] empresa.com',
      'josé ［at］ empresa.com', 'José ＠ Empresa.com', 'josé@empresa.com', 'joão [at] empresa.com', 'João [at] empresa [dot] com',
      'joao arroba empresa.com', 'joao [arroba] empresa.com', 'joao arroba empresa ponto com ponto br', 'joao-arroba-empresa-ponto-com',
      'joao-at-empresa-com', 'joao_at_empresa.com', 'fulano [at] email.com', 'fulano at email dot com',
      'joao%40empresa.com', 'joao%2540empresa.com', 'joao&#64;empresa.com', 'joao&#x40;empresa.com', 'jo​ao@empresa.com',
    ];
    for (const v of emails) {
      expect(looksPersonal(v), v).toBe(true);
      expect(refToken(v, 80), v).toBe('');
    }
  });

  test('marcadores [at], (at), {at} e [arroba] em texto legítimo (sem identificador antes e domínio depois) não são e-mail', () => {
    const legitimos = [
      '[at]', '(at)', '{at}', '[arroba]', '(arroba)', '[at] 50% off', '[arroba] 15kg', 'campanha [at]', 'cotação por [arroba]',
      'use (at) para marcar', 'use o marcador (at) no início do texto', 'cotação por [arroba] do boi', 'oferta (at) 2026', 'tag [at] 10 off',
      'preco-{at}-50', 'promo [at] -50', 'sorteio (arroba) 2026', 'sorteio [arroba]: 3 prêmios',
    ];
    for (const v of legitimos) {
      expect(looksPersonal(v), v).toBe(false);
      expect(refToken(v, 80), v).not.toBe('');
    }
  });

  test('e-mails ofuscados com colchetes continuam detectados (identificador antes + domínio depois)', () => {
    const emails = [
      'fulano [at] email.com', 'fulano (at) email', 'fulano[at]email', 'fulano {at} email.com', 'fulano <at> email.com',
      'josé [at] empresa.com', 'josé[at]empresa.com', 'andré (at) empresa.com', 'joão [at] empresa.com', 'zé (arroba) empresa.com.br',
      'joao [arroba] empresa.com', 'João [at] empresa [dot] com', 'joao[dot]silva[at]empresa[dot]com', 'josé ［at］ empresa.com', 'joão [at] é.com',
      'contato: fulano [at] email.com.', 'fulano (at) email, ligue depois', '(fulano [at] email.com)', 'a.b-c_d [at] x-y.com.br',
    ];
    for (const v of emails) {
      expect(looksPersonal(v), v).toBe(true);
      expect(refToken(v, 80), v).toBe('');
    }
  });

  test('e-mail ofuscado com domínio pontuado é detectado mesmo seguido de texto', () => {
    const emails = [
      'fulano [at] empresa.com ligue amanhã', 'fulano (at) empresa.com.br e depois', 'fulano[at]empresa.com texto',
      'pedido de fulano [at] email.com para orçamento', 'fulano {at} empresa.io 47', 'zé <at> loja.com.br urgente', 'fulano [at] empresa.tech depois',
      'josé [at] empresa [dot] com me chame', 'jose [at] empresa [dot] com me chame', 'fulano [at] empresa [dot] com [dot] br urgente',
      'joão (arroba) empresa ponto com ligue', 'joao (arroba) empresa ponto com ponto br ligue depois', 'fulano [at] empresa dot com texto',
      'fulano [at] empresa . com depois', 'josé ［at］ empresa.com depois do almoço',
    ];
    for (const v of emails) {
      expect(looksPersonal(v), v).toBe(true);
      expect(refToken(v, 80), v).toBe('');
    }
  });

  test('domínio sem ponto mantém a exigência de término ou pontuação', () => {
    for (const v of ['fulano (at) email', 'fulano (at) email.', 'fulano (at) email, ligue depois', 'fulano [at] email;', '(fulano [at] email)']) {
      expect(looksPersonal(v), v).toBe(true);
    }
    for (const v of ['fulano [at] email e depois', 'fulano (at) email ligue amanhã', 'fulano {arroba} email me chame']) {
      expect(looksPersonal(v), v).toBe(false);
    }
  });

  test('frases legítimas com marcadores e as palavras "ponto"/"dot" continuam passando', () => {
    const frases = [
      'use (at) para mencionar o perfil', 'o símbolo [at] aparece antes do usuário', 'digite (at) e depois o nome', 'cotação [arroba] do boi gordo hoje',
      'preço (at) 15 reais', 'sorteio [at] meia-noite hoje', 'use o marcador (at) no ponto de venda', 'marque (at) no ponto de entrega da loja',
      'use [arroba] dot para separar', 'promo (at) loja ponto 2026', 'ponto de venda [at] 2026', 'retirada no ponto (at) 10h',
    ];
    for (const v of frases) {
      expect(looksPersonal(v), v).toBe(false);
      expect(refToken(v, 80), v).not.toBe('');
    }
  });

  test('limites do marcador entre colchetes: "palavra [at] palavra" que termina o valor é lido como e-mail; seguido de mais texto não', () => {
    expect(looksPersonal('marcador [arroba] sozinho')).toBe(true); // falso positivo conhecido: parece e-mail ofuscado
    expect(looksPersonal('fulano [at] email e depois')).toBe(false); // falso negativo conhecido: domínio seguido de mais palavras
  });

  test('"9 9999 0000": celular local em grupos 1-4-4, sem DDD, não é detectado (comportamento documentado)', () => {
    // Sem DDD e sem 5 dígitos juntos, o formato é ambíguo com IDs e códigos curtos; a proteção só reconhece 9xxxx-xxxx e celular com DDD.
    // Se o cliente quiser cobrir também este formato, é uma regra nova (ex.: /(^|\D)9[\s.-]\d{4}[\s.-]\d{4}(\D|$)/) a aprovar à parte.
    expect(looksPersonal('9 9999 0000')).toBe(false);
    expect(refToken('9 9999 0000', 30)).toBe('9-9999-0000');
    // o mesmo número com DDD, ou no formato 9xxxx-xxxx, é detectado
    expect(looksPersonal('47 9 9999 0000')).toBe(true);
    expect(looksPersonal('99999-0000')).toBe(true);
  });

  test('domínios isolados legítimos passam (gmail.com, uol.com.br…): não são dado pessoal', () => {
    for (const v of ['gmail.com', 'uol.com.br', 'yahoo.com', 'outlook.com', 'bol.com.br', 'newsletter-outlook.com', 'live.com', 'yahoo']) {
      expect(looksPersonal(v), v).toBe(false);
      expect(refToken(v, 80), v).toBe(v);
    }
  });

  test('telefones brasileiros: formatos, separadores extras e dígitos por extenso', () => {
    const telefones = [
      '47999990000', '(47) 99999-0000', '(47)99999-0000', '+55 47 99999-0000', '+5547999990000', '5547999990000', '47 99999 0000', '47.99999.0000',
      '47/99999/0000', '47_99999_0000', '4799999-0000', '99999-0000', '47 9 9999 0000', '(47) 3355-1234', '47 3355 1234', '47-3355-1234', '554733551234',
      '047 99999 0000', 'wa.me/5547999990000', '4 7 9 9 9 9 9 0 0 0 0',
      'quatro sete nove nove nove nove nove zero zero zero zero',
    ];
    for (const v of telefones) expect(looksPersonal(v), v).toBe(true);
  });

  test('telefone misturado com outros números e textos é encontrado', () => {
    const misturados = [
      'id 2026-11-30 47 99999 0000', 'pedido 123 tel 47 99999 0000 urgente', 'contato: joão (47) 3355-1234 ou joao arroba x.com',
      'ref 6489231705 47999990000', '20261130 47 99999-0000', 'sku-0123456789-47999990000', 'ligue (47) 3355-1234', 'tel: 47 99999 0000 (joao)',
      'cnpj 65.977.151/0001-40 fone (47) 99999-0000',
    ];
    for (const v of misturados) {
      expect(looksPersonal(v), v).toBe(true);
      expect(refToken(v, 80), v).toBe('');
    }
  });

  test('IDs de campanha e anúncio de 10 a 18 dígitos são preservados', () => {
    const ids = ['6489231705', '20123456789', '120210000000', '1202100000001', '12021000000012', '120210000000123', '1202100000001234', '12021000000012345', '120210000000123456'];
    expect(ids.map((i) => i.length)).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18]);
    for (const v of ids) {
      expect(looksPersonal(v), v).toBe(false);
      expect(refToken(v, 30), v).toBe(v);
    }
    for (const v of ['id_campanha_6489231705', 'campanha-6489231705-anuncio-120210000000', 'adset-120210000000', 'q4-2026-id-120210000000123456']) {
      expect(looksPersonal(v), v).toBe(false);
    }
  });

  test('CNPJ, SKU, pedido e datas são preservados', () => {
    const ok = [
      '65977151000140', 'cnpj 65.977.151/0001-40', 'sku-0123456789', 'pedido-12345678901', 'pedido-12345678901 sku-0123456789',
      '20261130123456', '2026-11-30-12', '2026.11.30.12.00', '2026-11-30', '20261130', '2025-2026-2027', 'promo-2025-2026',
      '2026-11-30 cnpj 65.977.151/0001-40', 'v1.2.3.4.5.6.7.8.9', '1 2 3 4 5 6 7 8 9', 'ad 111-222-333', '0800 123 4567', '08001234567',
    ];
    for (const v of ok) expect(looksPersonal(v), v).toBe(false);
  });

  test('decisão aprovada: ID de 11 dígitos idêntico a celular brasileiro é descartado', () => {
    expect(looksPersonal('11999990000')).toBe(true);
    expect(looksPersonal('pedido 11999990000')).toBe(true);
    expect(refToken('11999990000', 30)).toBe('');
  });

  test('limitações documentadas: o que a proteção não detecta', () => {
    for (const v of ['4733551234', '999990000', '3355-1234', '9999-0000', 'joaoempresa.com.br', 'joao.empresa.com', 'joaosilva-gmail-com', 'joao silva', 'maria']) {
      expect(looksPersonal(v), v).toBe(false);
    }
    for (const v of ['look at shop.com', 'promo at store.br']) expect(looksPersonal(v), v).toBe(true); // regra "at + domínio" mantida
  });

  test('caracteres percentuais malformados: não lançam erro e não escondem e-mail nem telefone', () => {
    const lixo = ['%', '%%', '100%', '%zz', '%E0%A4%A', '%E0%A4', 'promo%2', '%c3%28'];
    for (const v of lixo) {
      expect(() => looksPersonal(v), v).not.toThrow();
      expect(looksPersonal(v), v).toBe(false);
      expect(refToken(v, 30), v).toMatch(/^[a-z0-9._-]*$/);
    }
    // refToken não decodifica %xx (só a detecção decodifica; a URL já chega decodificada pelo navegador): resíduo vira texto inofensivo
    expect(refToken('promo%20black%20friday', 30)).toBe('promo-20black-20friday');
    // sequência malformada no mesmo valor de um dado pessoal: o dado é encontrado mesmo assim
    for (const v of ['joao%40empresa.com%', 'joao%40empresa.com%zz', '%E0%A4%Ajoao%40empresa.com', '%%40', '47%2099999%200000%', 'tel%2047%2099999%200000%E0%A4%A']) {
      expect(looksPersonal(v), v).toBe(true);
      expect(refToken(v, 30), v).toBe('');
    }
  });

  test('limite de 140 caracteres com IDs longos e campos no tamanho máximo', () => {
    const a: Attribution = {
      first: touch({ channel: 'paid' }),
      last: touch({ channel: 'paid', source: 'google', medium: 'cpc', campaign: '120210000000123456', content: '12021000000012345' }),
    };
    const ref = buildRef(a, 'reposicao-450');
    expect(ref).toBe('Ref: gp1|L=paid,google,cpc,120210000000123456,12021000000012345|F=paid|P=reposicao-450');
    expect(ref.length).toBeLessThanOrEqual(140);
    const cheio: Attribution = { first: touch({ channel: 'organic' }), last: touch({ channel: 'referral', source: 'a'.repeat(20), medium: 'b'.repeat(16), campaign: '1'.repeat(30), content: 'c'.repeat(24) }) };
    for (const p of ['p'.repeat(32), 'balcao-combo']) {
      const r = buildRef(cheio, p);
      expect(r.length, p).toBeLessThanOrEqual(140);
      expect(r, p).toMatch(REF_RE);
    }
  });

  test('buildRef: nome, telefone e e-mail em source, campaign e content nunca chegam à referência', () => {
    const a: Attribution = {
      first: touch({ channel: 'paid' }),
      last: touch({ channel: 'paid', source: 'joão silva (47) 99999-0000', medium: 'cpc', campaign: 'fulano@email.com', content: 'maria silva 47999990000' }),
    };
    const ref = buildRef(a, 'backdrop-300');
    expect(ref).toBe('Ref: gp1|L=paid,,cpc,,|F=paid|P=backdrop-300');
    expect(ref).not.toMatch(/joao|silva|maria|fulano|email|47|9999/i);
  });

  test('limite rígido: referência completa nunca passa de 140 caracteres e mantém a estrutura', () => {
    const big = 'x'.repeat(200);
    for (const produto of ['', 'p'.repeat(100), 'backdrop-300']) {
      const a: Attribution = { first: touch({ channel: 'organic' }), last: touch({ channel: 'referral', source: big, medium: big, campaign: big, content: big }) };
      const ref = buildRef(a, produto);
      expect(ref.length, produto).toBeLessThanOrEqual(140);
      expect(ref, produto).toMatch(REF_RE);
    }
  });

  test('conteúdo de storage sem produto deixa P vazio, mas a posição existe', () => {
    const a: Attribution = { first: touch({}), last: touch({}) };
    expect(buildRef(a)).toBe('Ref: gp1|L=direct,,,,|F=direct|P=');
  });
});

test.describe('referência nos links do site', () => {
  test('menu: mensagem original intacta + referência ao final, sem term nem gclid', async ({ page }) => {
    await page.goto(UTM);
    const t = textOf(await page.locator('[data-contact] a[href^="https://wa.me/"]').getAttribute('href'));
    const { msg, ref } = split(t);
    expect(msg).toBe('Olá! Vim pelo site e gostaria de um orçamento.');
    expect(msg).not.toContain('Ref:');
    expect(ref).toBe('Ref: gp1|L=paid,google,cpc,backdrop-pro,anuncio-a|F=paid|P=');
    expect(t).not.toMatch(/segredo|Cj0KCQ/);
    expect(t.endsWith(ref)).toBe(true);
  });

  test('visita direta também leva referência (canal direct)', async ({ page }) => {
    await page.goto('/');
    const { ref } = split(textOf(await page.locator('[data-contact] a[href^="https://wa.me/"]').getAttribute('href')));
    expect(ref).toBe('Ref: gp1|L=direct,,,,|F=direct|P=');
  });

  test('a primeira origem fica em F e a última em L', async ({ page }) => {
    await page.goto('/');
    await page.goto('/?utm_source=instagram&utm_medium=social&utm_campaign=c2');
    const { ref } = split(textOf(await page.locator('[data-contact] a[href^="https://wa.me/"]').getAttribute('href')));
    expect(ref).toBe('Ref: gp1|L=social,instagram,social,c2,|F=direct|P=');
  });

  test('delimitadores vindos da URL não quebram os campos', async ({ page }) => {
    await page.goto('/?utm_source=a%2Cb&utm_medium=cpc&utm_campaign=x%7Cy%3Dz&utm_content=um%20dois');
    const { ref } = split(textOf(await page.locator('[data-contact] a[href^="https://wa.me/"]').getAttribute('href')));
    expect(ref).toMatch(REF_RE);
    expect(ref).toBe('Ref: gp1|L=paid,a-b,cpc,x-y-z,um-dois|F=paid|P=');
  });

  test('dados pessoais em utm_source, utm_campaign e utm_content não chegam a nenhum link de WhatsApp', async ({ page }) => {
    const casos = [
      { source: 'João Silva (47) 99999-0000', campaign: 'fulano@email.com', content: 'Maria Silva 47999990000' },
      { source: 'ana at gmail dot com', campaign: '+55 47 99999-0000', content: 'pedro [at] email.com' },
      { source: 'josé [at] empresa.com', campaign: '47/99999/0000', content: 'joao arroba empresa.com' },
      { source: 'contato joao%40empresa.com%', campaign: 'id 2026-11-30 47 99999 0000', content: 'João ＠ Empresa.com' },
    ];
    for (const c of casos) {
      const q = new URLSearchParams({ utm_source: c.source, utm_medium: 'cpc', utm_campaign: c.campaign, utm_content: c.content });
      await page.goto('/?' + q.toString());
      const links = await hrefs(page, 'a[href^="https://wa.me/"]');
      expect(links.length).toBeGreaterThan(5);
      for (const h of links) {
        const { ref } = split(textOf(h));
        expect(ref).toMatch(REF_RE);
        expect(ref.startsWith('Ref: gp1|L=paid,,cpc,,|F=paid|P=')).toBe(true); // source, campaign e content vazios; medium preservado
        expect(ref).not.toMatch(/jo[aã]o|silva|maria|pedro|ana|fulano|email|gmail|\d{4}/i);
      }
    }
  });

  test('IDs numéricos de campanha e anúncio vindos da URL são preservados na referência', async ({ page }) => {
    await page.goto('/?utm_source=google&utm_medium=cpc&utm_campaign=6489231705&utm_content=120210000000');
    const links = await hrefs(page, 'a[href^="https://wa.me/"]');
    expect(links.length).toBeGreaterThan(5);
    for (const h of links) expect(split(textOf(h)).ref).toMatch(/^Ref: gp1\|L=paid,google,cpc,6489231705,120210000000\|F=paid\|P=/);
  });

  test('valores enormes na URL: referência segue dentro do limite e estruturada', async ({ page }) => {
    const big = 'k'.repeat(300);
    await page.goto(`/?utm_source=${big}&utm_medium=${big}&utm_campaign=${big}&utm_content=${big}`);
    for (const h of await hrefs(page, 'a[href^="https://wa.me/"]')) {
      const { ref } = split(textOf(h));
      expect(ref.length).toBeLessThanOrEqual(140);
      expect(ref).toMatch(REF_RE);
    }
  });

  test('loja: produtos, categorias sob encomenda e sob medida levam mensagem padronizada e P estável', async ({ page }) => {
    await page.goto(UTM);
    const store = page.locator('#store');
    const all = await hrefs(page, '#store a[href^="https://wa.me/"]');
    expect(all).toHaveLength(10);
    const esperado: Record<string, string> = {
      'cat-letras': 'Olá! Vim pelo site do Grupo PRO e gostaria de solicitar um orçamento para Letras em PVC.',
      'cat-adesivos': 'Olá! Vim pelo site do Grupo PRO e gostaria de solicitar um orçamento para Adesivos personalizados.',
      backdrop: 'Olá! Vim pelo site do Grupo PRO e gostaria de solicitar um orçamento para o Backdrop PRO.',
      balcao: 'Olá! Vim pelo site do Grupo PRO e gostaria de solicitar um orçamento para o Balcão PRO.',
      display: 'Olá! Vim pelo site do Grupo PRO e gostaria de solicitar um orçamento para o Display Menu PRO.',
      'quadro-dust2': 'Olá! Vim pelo site do Grupo PRO e gostaria de solicitar um orçamento para o Quadro Decorativo Dust II.',
      'quadro-mirage': 'Olá! Vim pelo site do Grupo PRO e gostaria de solicitar um orçamento para o Quadro Decorativo Mirage.',
      rollup: 'Olá! Vim pelo site do Grupo PRO e gostaria de solicitar um orçamento para o Roll-up PRO.',
      tecido: 'Olá! Vim pelo site do Grupo PRO e gostaria de solicitar um orçamento para o Tecido Oxford personalizado.',
      'sob-medida': 'Olá! Vim pelo site do Grupo PRO e gostaria de solicitar um orçamento para um produto sob medida.',
    };
    const vistos: Record<string, string> = {};
    for (const h of all) {
      const full = textOf(h);
      const { msg, ref } = split(full);
      expect(ref).toMatch(REF_RE);
      expect(full).toBe(`${msg}\n\n${ref}`);
      const p = ref.match(/\|P=(.*)$/)![1];
      expect(p).not.toBe('');
      expect(ref).toBe(`Ref: gp1|L=paid,google,cpc,backdrop-pro,anuncio-a|F=paid|P=${p}`);
      vistos[p] = msg;
    }
    expect(vistos).toEqual(esperado);
    expect(await store.locator('[data-product]').count()).toBe(7);
  });

  test('cotador: tamanho padrão (300) gera P e mensagem corretos', async ({ page }) => {
    await page.goto(UTM);
    const cta = page.locator('.quote__cta');
    const antes = split(textOf(await cta.getAttribute('href')));
    expect(antes.ref).toContain('|P=backdrop-300');
    expect(antes.msg).toMatch(/^Olá! Vim pelo site e quero um orçamento: .+ 300 × 225 cm, quantidade 1\.$/);
  });

  test('formulário de contato: serviço vira identificador estável, dados pessoais ficam só na mensagem', async ({ page, context }) => {
    await context.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'ok' }));
    await page.goto(UTM);
    let leads = 0;
    await page.exposeFunction('countLead', () => { leads++; });
    await page.evaluate(() => window.addEventListener('lead:whatsapp', () => (window as unknown as { countLead: () => void }).countLead()));
    await page.locator('#f-nome').fill('Maria Silva');
    await page.locator('#f-servico').selectOption({ label: 'Impressão digital' });
    const [popup] = await Promise.all([page.waitForEvent('popup'), page.locator('form[data-form] button[type="submit"]').click()]);
    await popup.waitForURL(/wa\.me/);
    const { msg, ref } = split(textOf(popup.url()));
    expect(msg).toContain('Sou Maria Silva');
    expect(msg).toContain('Tenho interesse em: Impressão digital.');
    expect(ref).toBe('Ref: gp1|L=paid,google,cpc,backdrop-pro,anuncio-a|F=paid|P=impressao-digital');
    expect(ref).not.toMatch(/maria|silva/i);
    expect(leads).toBe(1); // um único evento de lead, como antes
  });

  test('formulário: produto da loja usa o id do catálogo', async ({ page, context }) => {
    await context.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'ok' }));
    await page.goto('/');
    await page.locator('#f-nome').fill('Ana');
    await page.locator('#f-servico').selectOption({ label: 'Backdrop PRO' });
    const [popup] = await Promise.all([page.waitForEvent('popup'), page.locator('form[data-form] button[type="submit"]').click()]);
    await popup.waitForURL(/wa\.me/);
    expect(split(textOf(popup.url())).ref).toBe('Ref: gp1|L=direct,,,,|F=direct|P=backdrop');
  });
});

test.describe('404: referência de rastreamento no link de WhatsApp', () => {
  test('com UTM: o link leva a referência e a mensagem original continua a mesma', async ({ page }) => {
    await page.goto('/404.html?utm_source=google&utm_medium=cpc&utm_campaign=c1');
    const { msg, ref } = split(textOf(await page.locator('a[data-wa]').getAttribute('href')));
    expect(msg).toBe('Olá! Vim pelo site e gostaria de um orçamento.');
    expect(ref).toBe('Ref: gp1|L=paid,google,cpc,c1,|F=paid|P=');
  });

  test('visita direta: referência com canal direct', async ({ page }) => {
    await page.goto('/404.html');
    const { ref } = split(textOf(await page.locator('a[data-wa]').getAttribute('href')));
    expect(ref).toBe('Ref: gp1|L=direct,,,,|F=direct|P=');
  });

  test('a 404 não carrega nenhum serviço de terceiros (sem Analytics)', async ({ page }) => {
    const externas: string[] = [];
    page.on('request', (r) => { if (!/127\.0\.0\.1|localhost|^data:|^blob:/.test(r.url())) externas.push(r.url()); });
    await page.goto('/404.html?utm_source=google&utm_medium=cpc');
    await page.waitForLoadState('networkidle');
    expect(externas).toEqual([]);
    expect(await page.evaluate(() => typeof (window as unknown as { gtag?: unknown }).gtag)).toBe('undefined');
  });

  test.describe('sem JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('o link fixo original continua funcionando (fallback), sem referência', async ({ page }) => {
      await page.goto('/404.html');
      expect(await page.locator('a[data-wa]').getAttribute('href')).toBe('https://wa.me/5547992911559?text=Ol%C3%A1!%20Vim%20pelo%20site%20e%20gostaria%20de%20um%20or%C3%A7amento.');
    });
  });
});

test.describe('todo link de WhatsApp tem atributo de conversão', () => {
  for (const path of ['/', '/valores/']) {
    test(`${path}: nenhum link wa.me sem data-wa ou data-wa-static`, async ({ page }) => {
      await page.goto(path);
      const todos = await page.locator('a[href^="https://wa.me/"]').count();
      expect(todos).toBeGreaterThan(5);
      const sem = await page.locator('a[href^="https://wa.me/"]').evaluateAll((as) => as
        .filter((a) => !a.hasAttribute('data-wa') && !a.hasAttribute('data-wa-static'))
        .map((a) => `${a.closest('[class]')?.className ?? ''} :: ${a.textContent?.trim()}`));
      expect(sem).toEqual([]);
    });
  }

  test('menu, contato e rodapé da home: os três links têm data-wa-static e continuam com a referência', async ({ page }) => {
    await page.goto(UTM);
    for (const sel of ['[data-contact] a[href^="https://wa.me/"]', '[data-ftr-contact] a[href^="https://wa.me/"]', 'a[href^="https://wa.me/"]:has-text("(47) 99291-1559")']) {
      const links = page.locator(sel);
      expect(await links.count(), sel).toBeGreaterThan(0);
      for (const l of await links.all()) {
        await expect(l, sel).toHaveAttribute('data-wa-static', '');
        expect(split(textOf(await l.getAttribute('href'))).ref, sel).toBe('Ref: gp1|L=paid,google,cpc,backdrop-pro,anuncio-a|F=paid|P=');
      }
    }
  });
});

test.describe('/valores/: pedidos e mensagens mais longos', () => {
  test('todos os links: mensagem completa preservada, referência por último, limites e P estável', async ({ page }) => {
    await page.goto(`/valores/${UTM.slice(1)}`);
    const links = await hrefs(page, 'a[href^="https://wa.me/"]');
    expect(links.length).toBeGreaterThan(10);
    const produtos: string[] = [];
    let maiorUrl = 0;
    for (const h of links) {
      maiorUrl = Math.max(maiorUrl, h.length);
      const t = textOf(h);
      const { msg, ref } = split(t);
      expect(ref, t).toMatch(REF_RE);
      expect(ref.length).toBeLessThanOrEqual(140);
      expect(t.endsWith(ref)).toBe(true);
      expect(msg).not.toContain('Ref:');
      if (/gostaria de (fechar meu pedido|fazer o pedido)/.test(msg)) {
        expect(msg.endsWith('Gostaria de confirmar as condições de entrega.'), msg).toBe(true);
        produtos.push(ref.match(/\|P=(.*)$/)![1]);
      }
    }
    expect(maiorUrl).toBeLessThan(2000);
    for (const id of ['backdrop-150', 'backdrop-225', 'backdrop-300', 'backdrop-375', 'backdrop-450', 'balcao-avulso', 'balcao-combo',
      'blackout-150', 'blackout-450', 'reposicao-150', 'reposicao-450']) expect(produtos, id).toContain(id);
  });

  test('trocar a forma de pagamento mantém o P e a mensagem terminando antes da referência', async ({ page }) => {
    await page.goto(`/valores/${UTM.slice(1)}`);
    const m300 = page.locator('.vl-model', { hasText: 'PRO 300' }).first();
    for (const pay of ['avista', '10', '3']) {
      await m300.locator(`input[value="${pay}"]`).check();
      const { msg, ref } = split(textOf(await m300.locator('.vl-buy__cta').getAttribute('href')));
      expect(ref).toBe('Ref: gp1|L=paid,google,cpc,backdrop-pro,anuncio-a|F=paid|P=backdrop-300');
      expect(msg).toContain('Modelo: PRO 300');
      expect(msg.endsWith('Gostaria de confirmar as condições de entrega.')).toBe(true);
    }
  });

  test('o clique no link não altera o href nem cria evento extra', async ({ page, context }) => {
    await context.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'ok' }));
    await page.goto(`/valores/${UTM.slice(1)}`);
    const cta = page.locator('.vl-model', { hasText: 'PRO 300' }).first().locator('.vl-buy__cta');
    const antes = await cta.getAttribute('href');
    let leads = 0;
    await page.exposeFunction('countLead', () => { leads++; });
    await page.evaluate(() => window.addEventListener('lead:whatsapp', () => (window as unknown as { countLead: () => void }).countLead()));
    const [popup] = await Promise.all([page.waitForEvent('popup'), cta.click()]);
    await popup.waitForLoadState();
    expect(await cta.getAttribute('href')).toBe(antes);
    expect(leads).toBe(0); // o evento "lead:whatsapp" é só do formulário; o clique segue pelo ouvinte atual de data-wa-static
  });
});
