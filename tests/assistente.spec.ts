import { test, expect, type Page } from '@playwright/test';
import { cleanText, restore, serialize, spaceOptions, suggestModel } from '../src/assistente/fluxo';

// Assistente PRO conversacional (Fase 1: Backdrop PRO e Balcão PRO) — src/assistente/

const KEY = 'gp-assist-chat';
const UTM = 'utm_source=instagram&utm_medium=paid_social&utm_campaign=modelo-teste&utm_content=criativo-a';
const REF = 'Ref: gp1|L=paid,instagram,paid_social,modelo-teste,criativo-a|F=paid|P=';

const chat = (page: Page) => page.locator('#assistente-chat');
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
const text = async (page: Page, sel: string) => new URL((await chat(page).locator(sel).getAttribute('href'))!).searchParams.get('text')!;
/** mensagem que o toque em "Continuar no WhatsApp" abre (com texto digitado, ela só existe no momento do toque) */
async function sendText(page: Page) {
  const url = await page.evaluate(() => {
    const a = document.querySelector<HTMLAnchorElement>('#assistente-chat [data-chat-send]')!;
    const original = window.open;
    let opened = '';
    window.open = (u?: string | URL) => { opened = String(u); return null; };
    const guard = (e: Event) => e.preventDefault(); // não navega de verdade
    addEventListener('click', guard);
    a.click();
    removeEventListener('click', guard);
    window.open = original;
    return opened || a.href;
  });
  return new URL(url).searchParams.get('text')!;
}
const directText = (page: Page) => text(page, '[data-chat-direct]');
const stored = (page: Page) => page.evaluate((k) => sessionStorage.getItem(k), KEY);
const step = (page: Page, id: string) => chat(page).locator(`[data-step="${id}"]`);
const pick = (page: Page, id: string, value: string) => step(page, id).locator(`[data-value="${value}"]`).click();
const options = async (page: Page, id: string) => (await step(page, id).locator('button[data-value]').allInnerTexts()).map(norm);
const fill = async (page: Page, id: string, value: string) => { await step(page, id).locator('input').fill(value); await step(page, id).getByRole('button', { name: 'Enviar' }).click(); };
const skip = (page: Page, id: string) => step(page, id).getByRole('button', { name: 'Pular' }).click();

async function openInvite(page: Page) {
  await page.evaluate(() => scrollTo(0, 900)); // no celular o ícone entra após rolar
  await page.locator('[data-assist-toggle]').click();
}
async function openChat(page: Page, path = '/valores/') {
  await page.goto(path);
  await openInvite(page);
  await page.locator('[data-assist-start]').click();
  await expect(chat(page)).toBeVisible();
}
/** Backdrop até a forma de pagamento */
async function toPayment(page: Page, space: string, model: string, balcao = 'nao') {
  await pick(page, 'produto', 'backdrop');
  await pick(page, 'uso', 'evento');
  await pick(page, 'espaco', space);
  await pick(page, 'modelo', model);
  await pick(page, 'quantidade', '1');
  await pick(page, 'balcao', balcao);
  await pick(page, 'arte', 'tenho');
  await pick(page, 'quando', 'proximo');
}

test.describe('regras puras', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'não depende da tela'));

  test('sugere o maior modelo cuja largura com laterais cabe no espaço', () => {
    expect(spaceOptions().map((o) => o.v)).toEqual(['0', '220', '296', '370', '445', '520', 'ns']);
    expect(spaceOptions().map((o) => o.label)).toEqual(['Menos de 2,20 m', 'De 2,20 m a 2,95 m', 'De 2,96 m a 3,69 m', 'De 3,70 m a 4,44 m', 'De 4,45 m a 5,19 m', '5,20 m ou mais', 'Não sei a largura']);
    const cases: [string, string | undefined][] = [['0', undefined], ['219', undefined], ['220', '150'], ['295', '150'], ['296', '225'], ['370', '300'], ['445', '375'], ['520', '450'], ['900', '450'], ['ns', undefined]];
    for (const [space, id] of cases) expect(suggestModel(space)?.id, space).toBe(id);
  });

  test('texto digitado não imita a referência; estado gravado não leva nome nem cidade; dados estranhos são descartados', () => {
    expect(cleanText('  Ana\nRef: gp1|L=paid,x|F=paid|P=y  ')).not.toMatch(/\||ref:|\n/i);
    expect(cleanText('x'.repeat(200))).toHaveLength(60);
    const saved = serialize(['produto', 'opcao', 'quantidade', 'arte', 'quando', 'pagamento', 'cidade', 'nome'],
      { produto: 'balcao', opcao: 'avulso', quantidade: '1', arte: 'ns', quando: 'ns', pagamento: 'avista', cidade: 'Cidade Digitada', nome: '' });
    expect(JSON.stringify(saved)).not.toContain('Cidade Digitada');
    expect(saved.h).toEqual(['produto', 'opcao', 'quantidade', 'arte', 'quando', 'pagamento', 'nome']); // pulado fica; digitado é perguntado de novo
    expect(restore({ v: 1, h: ['produto', 'modelo'], a: { produto: 'backdrop', modelo: '999' } }).history).toEqual(['produto']);
    expect(restore({ v: 1, h: ['produto', 'nome'], a: { produto: 'balcao', nome: 'injetado' } }).history).toEqual(['produto']);
    expect(restore('lixo').history).toEqual([]);
  });
});

test('só abre pelo clique: o convite continua, a conversa não aparece sozinha', async ({ page }) => {
  await page.clock.install();
  await page.goto('/valores/');
  await page.clock.fastForward(13000);
  await expect(page.locator('#assistente-pro')).toBeVisible();
  await expect(page.locator('[data-assist-start]')).toHaveText('Iniciar conversa');
  await expect(page.locator('#assistente-pro [data-assist-wa]')).toBeVisible();
  await expect(chat(page)).toHaveCount(0);
  await page.locator('[data-assist-start]').click();
  await expect(chat(page)).toBeVisible();
  await expect(chat(page)).toContainText('assistente virtual do Grupo PRO');
  await expect(step(page, 'produto').locator('button')).toHaveCount(3);
  await expect(chat(page).locator('[data-step]')).toHaveCount(1); // uma pergunta por vez
});

// tabela publicada: à vista, 3x, 6x e 10x (parcela, total)
const BACKDROP: [space: string, id: string, front: number, sides: number, pays: string[]][] = [
  ['220', '150', 150, 220, ['À vista · R$ 2.399,00', '3x de R$ 866,33 Total R$ 2.599,00', '6x de R$ 449,83 Total R$ 2.699,00', '10x de R$ 289,90 Total R$ 2.899,00']],
  ['296', '225', 225, 296, ['À vista · R$ 2.999,00', '3x de R$ 1.066,33 Total R$ 3.199,00', '6x de R$ 549,83 Total R$ 3.299,00', '10x de R$ 369,90 Total R$ 3.699,00']],
  ['370', '300', 300, 370, ['À vista · R$ 3.499,00', '3x de R$ 1.233,00 Total R$ 3.699,00', '6x de R$ 633,17 Total R$ 3.799,00', '10x de R$ 399,90 Total R$ 3.999,00']],
  ['445', '375', 375, 445, ['À vista · R$ 4.299,00', '3x de R$ 1.499,67 Total R$ 4.499,00', '6x de R$ 783,17 Total R$ 4.699,00', '10x de R$ 489,90 Total R$ 4.899,00']],
  ['520', '450', 450, 520, ['À vista · R$ 4.799,00', '3x de R$ 1.666,33 Total R$ 4.999,00', '6x de R$ 866,50 Total R$ 5.199,00', '10x de R$ 539,90 Total R$ 5.399,00']],
];

test('Backdrop: sugestão, medidas e preços oficiais nos cinco modelos', async ({ page }) => {
  await openChat(page);
  for (const [space, id, front, sides, pays] of BACKDROP) {
    await pick(page, 'produto', 'backdrop');
    await pick(page, 'uso', 'foto');
    await pick(page, 'espaco', space);
    const suggested = step(page, 'modelo').locator('.is-suggested');
    await expect(suggested).toHaveCount(1);
    await expect(suggested).toHaveAttribute('data-value', id);
    await expect(suggested).toContainText(`Frente ${front} × 225 cm · com laterais ${sides} cm`);
    await expect(step(page, 'modelo').locator('button')).toHaveCount(5); // troca manual disponível
    await pick(page, 'modelo', id);
    await expect(chat(page).locator('.pro-msg--note').last()).toContainText('não uma garantia de instalação');
    for (const [s, v] of [['quantidade', '1'], ['balcao', 'nao'], ['arte', 'tenho'], ['quando', 'ns']]) await pick(page, s, v);
    const shown = await options(page, 'pagamento');
    pays.forEach((p, i) => expect(shown[i], `PRO ${id}`).toContain(p));
    await chat(page).getByRole('button', { name: 'Recomeçar' }).click();
  }
});

test('Balcão: avulso e combo com os valores publicados', async ({ page }) => {
  await openChat(page);
  const offers: [string, string[]][] = [
    ['avulso', ['À vista · R$ 1.899,00', '3x de R$ 683,00 Total R$ 2.049,00', '6x de R$ 366,50 Total R$ 2.199,00', '10x de R$ 229,90 Total R$ 2.299,00']],
    ['combo', ['À vista · R$ 1.699,00', '3x de R$ 599,67 Total R$ 1.799,00', '6x de R$ 316,50 Total R$ 1.899,00', '10x de R$ 209,90 Total R$ 2.099,00']],
  ];
  for (const [opcao, pays] of offers) {
    await pick(page, 'produto', 'balcao');
    await pick(page, 'opcao', opcao);
    if (opcao === 'combo') await pick(page, 'modeloCombo', 'ns');
    for (const [s, v] of [['quantidade', '2'], ['arte', 'criar'], ['quando', 'mes']]) await pick(page, s, v);
    await expect(chat(page).locator('.pro-chat__log')).toContainText('5% de desconto na compra de duas unidades');
    await expect(chat(page).locator('.pro-chat__log')).toContainText('A criação da arte não está inclusa');
    const shown = await options(page, 'pagamento');
    pays.forEach((p, i) => expect(shown[i], opcao).toContain(p));
    await pick(page, 'pagamento', '6');
    await skip(page, 'cidade');
    await skip(page, 'nome');
    const msg = await sendText(page);
    expect(msg).toContain(`Produto: Balcão PRO (${opcao === 'combo' ? 'combo com Backdrop PRO' : 'venda avulsa'})`);
    expect(msg).toContain(opcao === 'combo' ? 'cartão em 6x de R$ 316,50 (total R$ 1.899,00), por unidade' : 'cartão em 6x de R$ 366,50 (total R$ 2.199,00), por unidade');
    expect(msg).toContain('Quantidade: 2');
    expect(msg).not.toMatch(/desconto|frete|Nome:|Cidade:|Ref:/i); // sem aceite: nada de referência; nada calculado
    await chat(page).getByRole('button', { name: 'Recomeçar' }).click();
  }
});

test('troca manual para modelo maior que o espaço avisa; espaço pequeno demais não sugere nada', async ({ page }) => {
  await openChat(page);
  await pick(page, 'produto', 'backdrop');
  await pick(page, 'uso', 'loja');
  await pick(page, 'espaco', '0');
  await expect(chat(page)).toContainText('nenhum modelo com laterais cabe');
  await expect(step(page, 'modelo').locator('.is-suggested')).toHaveCount(0);
  await chat(page).getByRole('button', { name: 'Voltar' }).click();
  await pick(page, 'espaco', '296');
  await pick(page, 'modelo', '450');
  await expect(chat(page).locator('.pro-msg--note').last()).toContainText('o PRO 450 com laterais mede 520 cm');
});

test('voltar, trocar modelo, recomeçar e encerrar', async ({ page }) => {
  await openChat(page);
  const back = chat(page).getByRole('button', { name: 'Voltar' });
  await expect(back).toBeDisabled();
  await toPayment(page, '370', '300');
  await back.click();
  await expect(step(page, 'quando')).toBeVisible();
  await pick(page, 'quando', 'ns');
  await pick(page, 'pagamento', 'avista');
  await skip(page, 'cidade');
  await skip(page, 'nome');
  await chat(page).getByRole('button', { name: 'Trocar o modelo' }).click();
  await pick(page, 'modelo', '375');
  expect(await sendText(page)).toContain('Produto: Backdrop PRO 375'); // as demais respostas ficam
  expect(await sendText(page)).toContain('à vista R$ 4.299,00');
  await chat(page).getByRole('button', { name: 'Recomeçar' }).click();
  await expect(step(page, 'produto')).toBeVisible();
  expect(await stored(page)).toBeNull();
  await pick(page, 'produto', 'balcao');
  expect(await stored(page)).not.toBeNull();
  await chat(page).getByRole('button', { name: 'Encerrar conversa' }).click();
  await expect(chat(page)).toBeHidden();
  expect(await stored(page)).toBeNull();
  await openInvite(page);
  await expect(page.locator('[data-assist-start]')).toHaveText('Iniciar conversa');
});

test('trocar o modelo e recarregar não apaga respostas, antes nem depois de escolher o novo', async ({ page }) => {
  await openChat(page);
  await toPayment(page, '370', '300');
  await pick(page, 'pagamento', '10');
  await skip(page, 'cidade');
  await skip(page, 'nome');
  const reopen = async () => {
    await page.reload();
    await openInvite(page);
    await page.locator('[data-assist-start]').click();
  };
  await chat(page).getByRole('button', { name: 'Trocar o modelo' }).click();
  await reopen(); // no meio da troca
  await expect(chat(page).locator('.pro-msg--user').filter({ hasText: '10x no cartão' })).toHaveCount(1);
  await pick(page, 'modelo', '375');
  await reopen(); // depois da troca
  await expect(chat(page).locator('[data-chat-send]')).toBeVisible(); // conversa completa, sem pergunta repetida
  const msg = await sendText(page);
  expect(msg).toContain('Produto: Backdrop PRO 375');
  expect(msg).toContain('cartão em 10x de R$ 489,90');
});

test('sem sugestão, a ressalva não cita largura informada', async ({ page }) => {
  await openChat(page);
  await pick(page, 'produto', 'backdrop');
  await pick(page, 'uso', 'evento');
  await pick(page, 'espaco', 'ns');
  await pick(page, 'modelo', '300');
  const note = chat(page).locator('.pro-msg--note').last();
  await expect(note).toHaveText('Confirme as medidas e o local com a equipe comercial.');
});

test('outro produto: só o WhatsApp direto, sem perguntas', async ({ page }) => {
  await openChat(page);
  await pick(page, 'produto', 'outro');
  await expect(chat(page)).toContainText('Por enquanto eu ajudo com Backdrop PRO e Balcão PRO');
  await expect(chat(page).locator('[data-step]')).toHaveCount(0);
  await expect(chat(page).locator('[data-chat-direct]')).toBeVisible();
  expect(await directText(page)).toContain('gostaria de ajuda para escolher o produto');
});

test.describe('com origem autorizada', () => {
  test.use({ storageState: 'tests/consent-marketing.json' });

  test('mensagem completa, Ref no formato atual e P= do produto; continua entre páginas', async ({ page }) => {
    await openChat(page, `/?${UTM}`);
    expect((await directText(page)).endsWith(`${REF}`)).toBe(true); // nada escolhido ainda: P= vazio
    await pick(page, 'produto', 'backdrop');
    expect((await directText(page)).endsWith(`${REF}backdrop`)).toBe(true);
    await pick(page, 'uso', 'evento');
    await pick(page, 'espaco', '370');
    await pick(page, 'modelo', '300');
    expect((await directText(page)).endsWith(`${REF}backdrop-300`)).toBe(true);
    await pick(page, 'quantidade', '1');

    // navega para outra página sem os parâmetros: conversa e origem permanecem
    await page.goto('/valores/');
    await openInvite(page);
    await expect(page.locator('[data-assist-start]')).toHaveText('Continuar a conversa');
    await page.locator('[data-assist-start]').click();
    await expect(step(page, 'balcao')).toBeVisible();
    for (const [s, v] of [['balcao', 'sim'], ['arte', 'tenho'], ['quando', 'proximo'], ['pagamento', '10']]) await pick(page, s, v);
    await fill(page, 'cidade', 'Cidade Exemplo SC');
    await fill(page, 'nome', 'Pessoa Exemplo');

    expect(await sendText(page)).toBe([
      'Olá! Resumo do Assistente PRO (site do Grupo PRO):', '',
      'Produto: Backdrop PRO 300',
      'Medidas: frente 300 × 225 cm; com laterais 370 cm',
      'Uso: Evento ou feira',
      'Largura disponível: De 3,70 m a 4,44 m',
      'Quantidade: 1',
      'Balcão PRO: sim, no combo',
      'Arte: Já tenho a arte',
      'Para quando: No próximo mês',
      'Pagamento de interesse: cartão em 10x de R$ 399,90 (total R$ 3.999,00), por unidade',
      'Balcão no combo: cartão em 10x de R$ 209,90 (total R$ 2.099,00), por unidade',
      'Cidade: Cidade Exemplo SC',
      'Nome: Pessoa Exemplo', '',
      'Gostaria de confirmar as medidas e as condições com a equipe.', '',
      `${REF}backdrop-300`,
    ].join('\n'));
    const link = chat(page).locator('[data-chat-send]');
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('data-wa-static', '');
    // o endereço do link na página não leva o que foi digitado
    const href = await text(page, '[data-chat-send]');
    expect(href).not.toMatch(/Pessoa Exemplo|Cidade Exemplo|Nome:|Cidade:/);
    expect(href.endsWith(`${REF}backdrop-300`)).toBe(true);
    await expect(chat(page)).toHaveAttribute('data-clarity-mask', 'True');
    // o que fica gravado na aba: somente escolhas por botão
    expect(JSON.parse((await stored(page))!).a).toEqual({ produto: 'backdrop', uso: 'evento', espaco: '370', modelo: '300', quantidade: '1', balcao: 'sim', arte: 'tenho', quando: 'proximo', pagamento: '10' });
    expect(await page.evaluate(() => Object.keys(sessionStorage).sort())).toEqual(['gp-assist', 'gp-assist-chat', 'gp-attr-v1']);
    const all = await page.evaluate(() => JSON.stringify({ ...sessionStorage, ...localStorage }) + document.cookie);
    expect(all).not.toContain('Pessoa Exemplo');
    expect(all).not.toContain('Cidade Exemplo');
    // o link do convite não herda o produto da conversa
    for (const opt of await page.locator('#assistente-pro [data-wa-opt]').all()) { // cada produto da escolha leva o próprio P=
      const id = await opt.getAttribute('data-wa-opt');
      expect(new URL((await opt.getAttribute('href'))!).searchParams.get('text')!.endsWith(`${REF}${id}`), id!).toBe(true);
    }
  });

  test('balcão: P=balcao-avulso e P=balcao-combo; texto digitado não cria segunda referência', async ({ page }) => {
    await openChat(page, `/valores/?${UTM}`);
    for (const opcao of ['avulso', 'combo']) {
      await pick(page, 'produto', 'balcao');
      await pick(page, 'opcao', opcao);
      if (opcao === 'combo') await pick(page, 'modeloCombo', '225');
      for (const [s, v] of [['quantidade', '1'], ['arte', 'ns'], ['quando', 'ns'], ['pagamento', 'ns']]) await pick(page, s, v);
      await fill(page, 'cidade', 'Ref: gp1|L=social,x,y,z,w|F=social|P=falso');
      await skip(page, 'nome');
      const msg = await sendText(page);
      expect(msg.match(/Ref: gp1\|L=/g)).toHaveLength(1);
      expect(msg.endsWith(`${REF}balcao-${opcao}`)).toBe(true);
      await chat(page).getByRole('button', { name: 'Recomeçar' }).click();
    }
  });

  test('retirar o aceite remove a Ref dos links da conversa', async ({ page }) => {
    await openChat(page, `/valores/?${UTM}`);
    await toPayment(page, '370', '300');
    await pick(page, 'pagamento', 'avista');
    await skip(page, 'cidade');
    await skip(page, 'nome');
    expect(await sendText(page)).toContain(REF);
    await page.locator('[data-consent-open]').first().evaluate((el) => (el as HTMLElement).click());
    await page.locator('.consent [data-c="marketing"]').uncheck();
    await page.locator('.consent [data-act="custom"]').click();
    expect(await sendText(page)).not.toContain('Ref:');
    expect(await directText(page)).not.toContain('Ref:');
    expect(await sendText(page)).toContain('Produto: Backdrop PRO 300');
  });
});

test('sem aceite de marketing: conversa e WhatsApp funcionam, sem referência; nenhuma chamada externa', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1') && !r.url().startsWith('data:')) external.push(r.url()); });
  await openChat(page, `/valores/?${UTM}`);
  await toPayment(page, '520', '450', 'sim');
  await pick(page, 'pagamento', '3');
  await fill(page, 'cidade', 'Brusque SC');
  await skip(page, 'nome');
  const msg = await sendText(page);
  expect(msg).toContain('cartão em 3x de R$ 1.666,33 (total R$ 4.999,00)');
  expect(msg).not.toContain('Ref:');
  expect(external).toEqual([]);
});

test('política de privacidade explica o armazenamento temporário da conversa', async ({ page }) => {
  await page.goto('/privacidade.html');
  const main = page.locator('main');
  await expect(main.locator('#assistente')).toHaveText('Conversa com o Assistente PRO');
  for (const t of ['armazenamento de sessão', 'Encerrar conversa', 'Cidade e nome são opcionais e não são guardados', 'só é enviado quando você confirma']) await expect(main).toContainText(t);
});

test('os preços do assistente são os mesmos da página /valores/', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'não depende da tela');
  await page.goto('/valores/');
  const pageValues = (key: string) => page.locator(`[data-buy="${key}"]`).evaluate(async (box) => {
    const out: string[] = [];
    for (const v of ['3', '6', '10']) {
      const input = box.querySelector<HTMLInputElement>(`input[value="${v}"]`)!;
      input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true }));
      out.push((box.querySelector('[data-out]') as HTMLElement).innerText);
    }
    return { cash: (box.querySelector('.vl-price__value') as HTMLElement).innerText, cards: out };
  });
  const keys = ['bd-150', 'bd-225', 'bd-300', 'bd-375', 'bd-450', 'bc-avulso', 'bc-combo'];
  const published: Awaited<ReturnType<typeof pageValues>>[] = [];
  for (const k of keys) published.push(await pageValues(k));
  await openInvite(page);
  await page.locator('[data-assist-start]').click();
  const money = (s: string) => norm(s).match(/R\$ [\d.]+,\d\d/g)!;
  for (const [i, key] of keys.entries()) {
    const id = key.split('-')[1];
    if (key.startsWith('bd')) await toPayment(page, 'ns', id);
    else {
      await pick(page, 'produto', 'balcao');
      await pick(page, 'opcao', id);
      if (id === 'combo') await pick(page, 'modeloCombo', 'ns');
      for (const [s, v] of [['quantidade', '1'], ['arte', 'tenho'], ['quando', 'ns']]) await pick(page, s, v);
    }
    const shown = await options(page, 'pagamento');
    expect(money(shown[0]), key).toEqual(money(published[i].cash));
    published[i].cards.forEach((card, n) => expect(money(shown[n + 1]), key).toEqual(money(card)));
    await chat(page).getByRole('button', { name: 'Recomeçar' }).click();
  }
});

test('responsivo: cabe na tela, sem rolagem lateral, controles sempre visíveis', async ({ page }) => {
  await openChat(page);
  const phone = page.viewportSize()!.width < 768;
  const fits = async () => {
    const { width, height } = page.viewportSize()!;
    await expect.poll(async () => { const b = (await chat(page).boundingBox())!; return b.x >= -1 && b.y >= -1 && b.x + b.width <= width + 1 && b.y + b.height <= height + 1; }).toBe(true);
    if (phone) await expect.poll(async () => { const b = (await chat(page).boundingBox())!; return [Math.round(b.width), Math.round(b.height) >= height - 1]; }).toEqual([width, true]); // depois da animação de entrada
    for (const sel of ['[data-chat="close"]', '[data-chat="end"]', '[data-chat-direct]']) await expect(chat(page).locator(sel)).toBeInViewport();
    expect(await chat(page).locator('.pro-chat__log').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  };
  await expect(chat(page)).toHaveAttribute('aria-modal', String(phone));
  await expect(page.locator('.fab')).toBeHidden();
  await fits();
  await toPayment(page, '370', '300', 'sim');
  await fits();
  await expect(step(page, 'pagamento').locator('button').first()).toBeInViewport();
  await pick(page, 'pagamento', '10');
  await skip(page, 'cidade');
  await skip(page, 'nome');
  await chat(page).locator('[data-chat-send]').scrollIntoViewIfNeeded();
  await expect(chat(page).locator('[data-chat-send]')).toBeInViewport();
  await fits();
  await page.keyboard.press('Escape');
  await expect(chat(page)).toBeHidden();
  await expect(page.locator('.fab')).toBeVisible();
  await expect(page.locator('[data-assist-toggle]')).toBeFocused();
});

test('menu completo oculta a janela de conversa enquanto aberto', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'no celular a conversa ocupa a tela inteira');
  await openChat(page, '/');
  await page.evaluate(() => scrollTo(0, 0)); // openInvite rola para baixo e recolhe o header; voltar ao topo traz o botão Menu à tela
  const menuBtn = page.locator('[data-menu-btn]');
  await expect(menuBtn).toBeInViewport();
  await menuBtn.click();
  await expect(chat(page)).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(chat(page)).toBeVisible();
});

test.describe('mascote', () => {
  const face = (page: Page) => chat(page).locator('.pro-chat__avatar .gp-bot-avatar');
  const mood = (page: Page, state: string) => expect(face(page)).toHaveAttribute('data-state', state);
  const STATES = ['idle', 'typing', 'thinking', 'summary', 'responding', 'confirm'];
  const running = (page: Page) => face(page).evaluate((svg) => document.getAnimations().filter((a) => a instanceof CSSAnimation && svg.contains((a.effect as KeyframeEffect).target)).length);
  const shown = (page: Page) => face(page).evaluate((svg) => [...svg.querySelectorAll('.gp-expr')].filter((g) => Number(getComputedStyle(g).opacity) > 0.9).map((g) => g.classList[1].replace('gp-expr-', '')).join(','));

  test('um só avatar animado no cabeçalho; nas mensagens, imagem estática de 28 px; nada no rodapé', async ({ page }) => {
    await openChat(page);
    await pick(page, 'produto', 'backdrop');
    await expect(chat(page).locator('.gp-bot-avatar')).toHaveCount(1);
    await expect(chat(page).locator('.pro-chat__avatar')).toHaveAttribute('aria-hidden', 'true');
    expect(await chat(page).locator('.pro-chat__avatar').evaluate((el) => [(el as HTMLElement).offsetWidth, (el as HTMLElement).offsetHeight])).toEqual([40, 40]);
    const bots = await chat(page).locator('.pro-msg--bot').count();
    const imgs = chat(page).locator('img.pro-row__avatar');
    await expect(imgs).toHaveCount(bots);
    expect(await imgs.evaluateAll((list) => (list as HTMLImageElement[]).every((i) => i.offsetWidth === 28 && i.offsetHeight === 28 && i.alt === ''))).toBe(true);
    await expect.poll(() => imgs.first().evaluate((i) => (i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    const source = await (await page.request.get((await imgs.first().getAttribute('src'))!.startsWith('data:') ? '/' : (await imgs.first().getAttribute('src'))!)).text();
    expect(source).not.toMatch(/<animate|@keyframes|<script/);
    await expect(chat(page).locator('.pro-chat__foot').locator('img, svg')).toHaveCount(0);
    // o estilo genérico dos ícones da janela não alcança o mascote
    expect(await face(page).evaluate((svg) => getComputedStyle(svg).stroke)).toBe('none');
    expect(await chat(page).locator('[data-chat="back"] svg').evaluate((s) => getComputedStyle(s).width)).toBe('15px');
  });

  test('as expressões seguem a conversa, sem atrasar as perguntas; confirmação só no acionamento do resumo', async ({ page }) => {
    await page.clock.install();
    await openChat(page);
    await mood(page, 'idle');
    await pick(page, 'produto', 'balcao');
    await expect(step(page, 'opcao')).toBeVisible(); // a próxima pergunta não espera a animação
    await mood(page, 'thinking');
    await page.clock.runFor(460);
    await mood(page, 'responding');
    await page.clock.runFor(920);
    await mood(page, 'idle');
    await pick(page, 'opcao', 'avulso');
    for (const [id, v] of [['quantidade', '1'], ['arte', 'ns'], ['quando', 'ns'], ['pagamento', 'avista']]) await pick(page, id, v);
    await page.clock.runFor(2000);
    await step(page, 'cidade').locator('input').fill('Itajaí');
    await mood(page, 'typing');
    await page.clock.runFor(1620);
    await mood(page, 'idle');
    await step(page, 'cidade').locator('input').fill('');
    await mood(page, 'idle');
    await fill(page, 'cidade', 'Itajaí SC');
    await mood(page, 'thinking');
    await page.clock.runFor(2000);
    await skip(page, 'nome');
    await expect(chat(page).locator('[data-chat-send]')).toBeVisible();
    await mood(page, 'summary');
    await page.clock.runFor(1320);
    await mood(page, 'idle');
    await chat(page).locator('[data-chat-direct]').evaluate((a) => { a.addEventListener('click', (e) => e.preventDefault(), { once: true }); (a as HTMLElement).click(); });
    await mood(page, 'idle'); // o contato direto não é confirmação do resumo
    expect(await sendText(page)).toContain('Itajaí SC');
    await mood(page, 'confirm');
    await expect(chat(page)).not.toContainText(/enviad[ao] com sucesso|mensagem enviada/i);
    await page.clock.runFor(1520);
    await mood(page, 'idle');
    await chat(page).locator('[data-chat="back"]').click();
    await mood(page, 'responding');
    await chat(page).locator('[data-chat="restart"]').click();
    await mood(page, 'responding');
    await pick(page, 'produto', 'balcao');
    await chat(page).locator('[data-chat="close"]').click();
    await mood(page, 'idle');
  });

  test('seis expressões, de 24 a 80 px', async ({ page }) => {
    await openChat(page);
    for (const state of STATES) {
      await face(page).evaluate((svg, s) => { (svg as SVGElement).dataset.state = s; }, state);
      await expect.poll(() => shown(page), { message: state }).toBe(state);
    }
    for (const size of [24, 32, 40, 56, 80]) {
      const box = await face(page).evaluate((svg, px) => { const host = svg.parentElement!; host.style.width = host.style.height = `${px}px`; return [(svg as SVGElement).clientWidth || svg.getBoundingClientRect().width, svg.getBoundingClientRect().height, document.documentElement.scrollWidth - innerWidth]; }, size);
      expect(box[2], `${size}px`).toBeLessThanOrEqual(0);
      expect(Math.abs(box[1] - (size - 4)), `${size}px`).toBeLessThan(2.5); // 2 px de respiro; a inclinação das expressões não conta
    }
  });

  for (const mode of ['prefers-reduced-motion', 'modo sem animação do site'] as const) {
    test(`movimento reduzido (${mode}): as expressões trocam sem animar`, async ({ page }) => {
      if (mode === 'prefers-reduced-motion') await page.emulateMedia({ reducedMotion: 'reduce' });
      await openChat(page);
      if (mode !== 'prefers-reduced-motion') await page.evaluate(() => document.documentElement.classList.add('rm'));
      for (const state of STATES) {
        await face(page).evaluate((svg, s) => { (svg as SVGElement).dataset.state = s; }, state);
        await expect.poll(() => shown(page), { message: state }).toBe(state);
        expect(await running(page), state).toBe(0);
      }
    });
  }

  test('com movimento normal o repouso anima e a janela fechada não anima nada', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openChat(page);
    await expect.poll(() => running(page)).toBeGreaterThan(0);
    await chat(page).locator('[data-chat="close"]').click();
    await expect.poll(() => running(page)).toBe(0);
  });
});

test.describe('mascote no convite', () => {
  const invite = (page: Page) => page.locator('#assistente-pro');
  const bot = (page: Page) => invite(page).locator('.fab__avatar .gp-bot-avatar');
  const running = (page: Page) => bot(page).evaluate((svg) => document.getAnimations().filter((a) => a instanceof CSSAnimation && svg.contains((a.effect as KeyframeEffect).target)).map((a) => (a as CSSAnimation).animationName));
  /** cada cópia do desenho só usa os próprios identificadores */
  const ownIds = (page: Page) => page.evaluate(() => {
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
    const own = [...document.querySelectorAll('.gp-bot-avatar')].every((svg) => [...svg.outerHTML.matchAll(/url\(#([^)]+)\)/g)].every((m) => svg.querySelector(`#${m[1]}`)));
    return { own, repeated: ids.filter((id, i) => ids.indexOf(id) !== i) };
  });

  test('o convite traz o mascote em repouso; textos, botões e ícone do WhatsApp continuam', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/valores/');
    await openInvite(page);
    await expect(bot(page)).toHaveAttribute('data-state', 'idle');
    await expect(invite(page).locator('.fab__avatar')).toHaveAttribute('aria-hidden', 'true');
    await expect(invite(page).locator('#assist-title')).toHaveText('Assistente PRO');
    await expect(invite(page).locator('.fab__assist-head small')).toHaveText('Atendimento comercial');
    await expect(page.locator('[data-assist-start]')).toHaveText('Iniciar conversa');
    await expect(invite(page).locator('[data-assist-wa]')).toHaveText('Conversar pelo WhatsApp');
    expect(await invite(page).locator('[data-assist-wa] svg path').getAttribute('d')).toMatch(/^M12 2\.2a9\.7/);
    const size = await invite(page).locator('.fab__avatar').evaluate((el) => [(el as HTMLElement).offsetWidth, el.querySelector('svg')!.clientWidth || (el as HTMLElement).clientWidth - 4]);
    expect(size[0]).toBeGreaterThanOrEqual(36);
    expect(size[0]).toBeLessThanOrEqual(42);
    expect(await bot(page).evaluate((svg) => getComputedStyle(svg).stroke)).toBe('none');
    await expect.poll(async () => (await running(page)).sort()).toEqual(expect.arrayContaining(['gp-idle-micro', 'gp-natural-blink']));
    expect((await running(page)).filter((n) => !/idle|blink|calm/.test(n))).toEqual([]);

    await page.locator('[data-assist-start]').click();
    await expect(chat(page)).toBeVisible();
    await expect(invite(page)).toBeHidden();
    await expect.poll(() => running(page)).toEqual([]);
    expect(await ownIds(page)).toEqual({ own: true, repeated: [] });
    await pick(page, 'produto', 'backdrop');
    await expect(bot(page)).toHaveAttribute('data-state', 'idle'); // as expressões da conversa não passam para o convite
    await chat(page).locator('[data-chat="close"]').click();
    await openInvite(page);
    await expect(bot(page)).toHaveAttribute('data-state', 'idle');
    await expect(page.locator('[data-assist-start]')).toHaveText('Continuar a conversa');
  });

  test('com movimento reduzido o mascote do convite fica parado', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await openInvite(page);
    await expect(bot(page)).toBeVisible();
    expect(await running(page)).toEqual([]);
  });
});
