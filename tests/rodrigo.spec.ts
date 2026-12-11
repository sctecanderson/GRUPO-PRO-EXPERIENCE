import { test, expect, type Page } from '@playwright/test';

// Página /rodrigo/: valores para quem já está em atendimento; a única saída é o WhatsApp da empresa
const WA = 'https://wa.me/5547992911559?text=';
const hrefs = (page: Page) => page.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
const messages = async (page: Page) => (await hrefs(page)).filter((h) => h.startsWith(WA)).map((h) => decodeURIComponent(h.slice(WA.length)));
const text = async (page: Page, id: string) => (await page.locator(`[data-buy="${id}"]`).innerText()).replace(/\s/g, ' ');
const decode = async (page: Page, selector: string) => decodeURIComponent(((await page.locator(selector).getAttribute('href')) ?? '').slice(WA.length));
const pick = async (page: Page, pack: string, size?: string) => {
  await page.locator(`[data-pacote="${pack}"]`).click();
  if (size) await page.locator(`[data-tam="${size}"]`).click();
};

test('rodrigo: abre sem barra e fica fora das buscas', async ({ page }) => {
  await page.goto('/rodrigo');
  await expect(page).toHaveURL(/\/rodrigo\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Oi, sou o Rodrigo. Vamos montar seu espaço?');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('rodrigo: nenhum caminho para outra área do site', async ({ page }) => {
  await page.goto('/rodrigo/');
  await expect(page.locator('[data-buy]')).toHaveCount(1);
  for (const h of await hrefs(page)) {
    if (h.startsWith(WA)) continue;
    expect(h, 'só âncoras da própria página').toMatch(/^#[a-z]+$/);
    await expect(page.locator(h)).toHaveCount(1);
  }
  await expect(page.locator('.rd-top a, form, iframe, [data-menu], .ftr')).toHaveCount(0);
});

test('rodrigo: preços de Backdrop, Balcão e combos', async ({ page }) => {
  await page.goto('/rodrigo/');
  const combos: Record<string, string> = { '150': 'R$ 4.098,00', '225': 'R$ 4.698,00', '300': 'R$ 5.198,00', '375': 'R$ 5.998,00', '450': 'R$ 6.498,00' };
  for (const [size, price] of Object.entries(combos)) {
    await pick(page, 'combo', size);
    expect(await text(page, 'monte'), size).toContain(price);
  }
  const backdrops: Record<string, string> = { '150': 'R$ 2.399,00', '225': 'R$ 2.999,00', '300': 'R$ 3.499,00', '375': 'R$ 4.299,00', '450': 'R$ 4.799,00' };
  for (const [size, price] of Object.entries(backdrops)) {
    await pick(page, 'backdrop', size);
    expect(await text(page, 'monte'), size).toContain(price);
  }
  await expect(page.locator('#combos')).toContainText('Com as laterais: 520 × 225 cm');
  await pick(page, 'balcao');
  expect(await text(page, 'monte')).toContain('R$ 1.899,00');
  await expect(page.locator('[data-largura]')).toBeHidden();
  await expect(page.locator('#combos')).toContainText('Peso do balcão: 10 kg');
});

test('rodrigo: cada pacote mostra a imagem certa', async ({ page }) => {
  await page.goto('/rodrigo/');
  await expect(page.locator('.painel')).toHaveCSS('opacity', '1');
  await pick(page, 'backdrop');
  await expect(page.locator('.foto--backdrop')).toHaveCSS('opacity', '1');
  await expect(page.locator('.painel')).toHaveCSS('opacity', '0');
  await pick(page, 'balcao');
  await expect(page.locator('.foto--balcao')).toHaveCSS('opacity', '1');
  await expect(page.locator('.foto--backdrop')).toHaveCSS('opacity', '0');
  const broken = await page.locator('img').evaluateAll(async (imgs) => {
    const list = imgs as HTMLImageElement[];
    await Promise.all(list.map((i) => { i.loading = 'eager'; return i.decode().catch(() => {}); }));
    return list.filter((i) => !i.naturalWidth).map((i) => i.src);
  });
  expect(broken).toEqual([]);
});

test('rodrigo: toda mensagem cita o produto, vai ao Rodrigo e não leva Ref', async ({ page }) => {
  await page.goto('/rodrigo/');
  await expect(page.locator('[data-buy]')).toHaveCount(1);
  for (const pack of ['combo', 'backdrop', 'balcao']) {
    await pick(page, pack);
    for (const pay of ['avista', '3', '6', '10']) {
      for (const radio of await page.locator(`[data-buy] input[value="${pay}"]`).all()) await radio.check({ force: true });
      const all = await messages(page);
      expect(all).toHaveLength(2); // configurador + botão fixo
      for (const m of all) {
        expect(m).toContain('Olá, Rodrigo!');
        expect(m).toMatch(/Backdrop|Balcão/);
        expect(m).not.toContain('Ref:');
      }
    }
  }
});

test('rodrigo: botão fixo é neutro até a escolha e depois a acompanha', async ({ page }) => {
  await page.goto('/rodrigo/');
  const label = page.locator('[data-cta]');
  await expect(label).toHaveText('Voltar a falar com o Rodrigo');
  expect(await decode(page, '[data-rodrigo-main]')).not.toContain('Escolhi:');
  await pick(page, 'combo', '375');
  await expect(label).toHaveText('Quero o combo de 3,75 m');
  expect(await decode(page, '[data-rodrigo-main]')).toContain('Escolhi: Combo Backdrop PRO 375 + Balcão PRO');
  await page.locator('[data-buy="monte"] input[value="avista"]').check({ force: true });
  expect(await decode(page, '[data-rodrigo-main]')).toContain('Pagamento: à vista\nValor: R$ 5.998,00');
  await pick(page, 'balcao');
  await expect(label).toHaveText('Quero o Balcão PRO');
  expect(await decode(page, '[data-rodrigo-main]')).toContain('Escolhi: Balcão PRO avulso');
});

test('rodrigo: mensagem do combo traz o modelo e a forma de pagamento', async ({ page }) => {
  await page.goto('/rodrigo/');
  const msg = () => decode(page, '[data-buy="monte"] .vl-buy__cta');
  expect(await msg()).toContain('Escolhi: Combo Backdrop PRO 300 + Balcão PRO');
  expect(await msg()).toContain('Backdrop PRO 300: 10x de R$ 399,90 (total R$ 3.999,00)');
  expect(await msg()).toContain('Balcão PRO: 10x de R$ 209,90');
  await page.locator('[data-buy="monte"] input[value="avista"]').check({ force: true });
  expect(await msg()).toContain('Pagamento: à vista\nValor: R$ 5.198,00');
});

test.describe('com cookies de marketing já aceitos e URL de campanha', () => {
  test.use({ storageState: 'tests/consent-marketing.json' });

  test('rodrigo: não rastreia, não carrega terceiros e não altera a mensagem', async ({ page, context }) => {
    const external: string[] = [];
    page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1')) external.push(r.url()); });
    await page.goto('/rodrigo/?utm_source=google&utm_medium=cpc&utm_campaign=teste&gclid=abc123');
    await page.waitForLoadState('networkidle');
    expect(external).toEqual([]);
    expect(await context.cookies()).toEqual([]);
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
    for (const m of await messages(page)) expect(m).not.toContain('Ref:');
  });
});

test('rodrigo: botão do Rodrigo sempre visível e sem rolagem lateral', async ({ page }) => {
  await page.goto('/rodrigo/');
  const button = page.locator('[data-rodrigo-main]');
  await expect(button).toBeInViewport();
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await expect(button).toBeInViewport();
  await expect(page.locator('.rd-legal')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
