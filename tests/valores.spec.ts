import { test, expect } from '@playwright/test';

// Página comercial /valores/: preços e totais vindos de src/content/valores.ts, parcelamento, WhatsApp, rotas e temas
const BACKDROP = [
  ['150', 'R$ 2.399,00', 'R$ 289,90', 'R$ 2.899,00'],
  ['225', 'R$ 2.999,00', 'R$ 369,90', 'R$ 3.699,00'],
  ['300', 'R$ 3.499,00', 'R$ 399,90', 'R$ 3.999,00'],
  ['375', 'R$ 4.299,00', 'R$ 489,90', 'R$ 4.899,00'],
  ['450', 'R$ 4.799,00', 'R$ 539,90', 'R$ 5.399,00'],
];
const wa = (href: string | null) => decodeURIComponent(href ?? '');

test('valores: rota direta, sem barra e header da home', async ({ page }) => {
  await page.goto('/valores');
  await expect(page).toHaveURL(/\/valores\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sua marca merece estar em destaque.');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/valores\/$/);
  expect(await page.locator('script[type="application/ld+json"]').count()).toBe(1);

  await page.goto('/');
  const cta = page.locator('.hdr__cta');
  await expect(cta).toHaveText('VER VALORES');
  await expect(cta).toHaveAttribute('href', '/valores/');
});

test('header: brilho do CTA pulsa, para no hover/foco e com animações desativadas', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'CTA do header oculto no celular');
  await page.goto('/');
  const cta = page.locator('.hdr__cta');
  const anim = () => cta.evaluate((el) => getComputedStyle(el, '::after').animationName);
  await expect.poll(anim).toBe('cta-pulse');
  await cta.hover();
  expect(await anim()).toBe('none');
  await page.mouse.move(0, 400);
  await cta.focus();
  expect(await anim()).toBe('none');
  await cta.blur();
  await page.evaluate(() => document.documentElement.classList.add('rm'));
  expect(await anim()).toBe('none');
});

test('destaque: VER VALORES é o único botão do hero e a cor se repete nos destaques', async ({ page }) => {
  const cor = (seletor: string, propriedade: string) => page.locator(seletor).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), propriedade);
  await page.goto('/');
  const botoes = page.locator('.hero__ctas a');
  await expect(botoes).toHaveCount(1);
  await expect(botoes).toContainText('VER VALORES');
  await expect(botoes).toHaveAttribute('href', '/valores/');
  const destaque = await cor('.hero__cta', 'background-color');
  expect(destaque).toBe('rgb(255, 138, 31)');

  await page.goto('/valores/#backdrop');
  expect(await cor('.vl-badge', 'background-color')).toBe(destaque);
  expect(await cor('.vl-model.is-featured article', 'box-shadow')).toContain(destaque);
  expect(await cor('.vl-offer--combo', 'box-shadow')).toContain(destaque);
  expect(await cor('.vl-save', 'background-color')).toBe(destaque);
});

test('valores: preços, parcelamento, totais e pedido pelo WhatsApp', async ({ page }) => {
  await page.goto('/valores/#backdrop');
  const models = page.locator('.vl-model');
  await expect(models).toHaveCount(5);
  for (const [i, [id, avista, p10, t10]] of BACKDROP.entries()) {
    const m = models.nth(i);
    await expect(m.locator('h3')).toHaveText(`PRO ${id}`);
    await expect(m.locator('.vl-price__value')).toHaveText(avista);
    await expect(m.locator('.vl-pay__out')).toContainText(`10x de ${p10}`);
    await expect(m.locator('.vl-pay__out')).toContainText(`Total no cartão ${t10}`);
  }
  await expect(models.nth(2).locator('.vl-badge')).toHaveText('Mais procurado');
  await expect(models.nth(3).locator('.vl-model__dims')).toContainText('A confirmar');

  // PRO 300: à vista → mensagem igual à referência comercial
  const m300 = models.nth(2);
  await m300.locator('input[value="avista"]').check();
  await expect(m300.locator('.vl-pay__out')).toContainText('Pagamento único à vista');
  const msg = wa(await m300.locator('.vl-buy__cta').getAttribute('href'));
  expect(msg).toMatch(/^https:\/\/wa\.me\/5547992911559\?text=/);
  expect(msg).toContain('Olá! Vi o Backdrop PRO 300 no site do Grupo PRO e gostaria de fechar meu pedido.\n\nModelo: PRO 300\nMedidas: 300 × 225 cm\nPagamento: à vista\nValor: R$ 3.499,00\n\nGostaria de confirmar as condições de entrega.');

  // 3x sem valor oficial: nada é calculado
  await m300.locator('input[value="3"]').check();
  await expect(m300.locator('.vl-pay__out')).toContainText('Condição confirmada pelo atendimento');
  expect(wa(await m300.locator('.vl-buy__cta').getAttribute('href'))).toContain('Pagamento: cartão em 3x (condição a confirmar)');

  // 10x de volta
  await m300.locator('input[value="10"]').check();
  expect(wa(await m300.locator('.vl-buy__cta').getAttribute('href'))).toContain('Pagamento: cartão em 10x de R$ 399,90\nValor total: R$ 3.999,00');

  // teclado: setas trocam a forma de pagamento
  await m300.locator('input[value="10"]').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(m300.locator('input[value="6"]')).toBeChecked();
});

test('valores: Balcão, Blackout, reposição e condições', async ({ page }) => {
  await page.goto('/valores/#balcao');
  const offers = page.locator('.vl-offer');
  await expect(offers.nth(0).locator('.vl-price__value')).toHaveText('R$ 1.899,00');
  await expect(offers.nth(0).locator('.vl-pay__out')).toContainText('10x de R$ 229,90');
  await expect(offers.nth(1).locator('.vl-price__value')).toHaveText('R$ 1.699,00');
  await expect(offers.nth(1).locator('.vl-pay__out')).toContainText('10x de R$ 209,90');
  await expect(offers.nth(1)).toContainText('Economize R$ 200,00 à vista');
  expect(wa(await offers.nth(1).locator('.vl-buy__cta').getAttribute('href'))).toContain('Opção: combo com Backdrop PRO');

  const bo = page.locator('[data-tiles="blackout"] .vl-tile__price');
  await expect(bo).toHaveText(['R$ 180,00à vista', 'R$ 195,00à vista', 'R$ 220,00à vista', 'R$ 250,00à vista', 'R$ 285,00à vista']);
  await expect(page.locator('[data-tiles="blackout"] .vl-tile__inst').first()).toContainText('ou 10x de R$ 22,50');
  const rp = page.locator('[data-tiles="reposicao"] .vl-tile__price');
  await expect(rp).toHaveText(['R$ 699,00à vista', 'R$ 799,00à vista', 'R$ 899,00à vista', 'R$ 1.099,00à vista', 'R$ 1.199,00à vista']);
  await expect(page.locator('[data-tiles="reposicao"] .vl-tile__inst').last()).toContainText('ou 10x de R$ 137,90');
  await expect(page.locator('#reposicao')).toContainText('Frete da reposição não incluso');
  await expect(page.locator('#condicoes')).toContainText('5% de desconto na compra de duas unidades');

  // demonstração do Blackout
  await page.locator('input[name="light"][value="off"]').check();
  await expect(page.locator('[data-light]')).not.toHaveClass(/is-on/);

  // nenhum link vazio; todas as âncoras existem
  const hrefs = await page.locator('main a').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
  for (const h of hrefs) {
    expect(h, 'link sem destino').not.toBe('');
    if (h.startsWith('#')) expect(await page.locator(h).count(), h).toBe(1);
  }
});

test('valores: tema claro, alto contraste e sem erros', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('gp-prefs', JSON.stringify({ theme: 'light', contrast: true, motion: 'off' })));
  await page.goto('/valores/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('html')).toHaveClass(/rm/);
  await expect(page.locator('.hdr .logo--preta')).toBeVisible();
  const bg = await page.locator('main.vl').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe('rgb(240, 242, 240)');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});
