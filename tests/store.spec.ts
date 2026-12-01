import { test, expect } from '@playwright/test';

// Store: categorias filtram a vitrine, links têm destino, imagens carregam, segunda foto acessível sem hover
test('store: categorias, links, imagens e segunda foto', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.querySelector('#store')!.scrollIntoView());
  await page.waitForTimeout(1200);
  const store = page.locator('#store');
  await expect(store.locator('[data-product]')).toHaveCount(7);

  await store.locator('button[data-cat="quadros"]').click();
  await expect(store.locator('[data-product]:visible')).toHaveCount(2);
  await expect(store.locator('[data-store-status]')).toContainText('Quadros decorativos');
  await store.locator('[data-all]').click();
  await expect(store.locator('[data-product]:visible')).toHaveCount(7);

  // nenhum link sem destino: âncoras internas existentes ou WhatsApp oficial
  const hrefs = await store.locator('a').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href') ?? ''));
  for (const h of hrefs) {
    if (h.startsWith('#')) expect(await page.locator(h).count(), h).toBe(1);
    else if (h.startsWith('/valores/')) expect(['/valores/#backdrop', '/valores/#balcao']).toContain(h);
    else expect(h).toMatch(/^https:\/\/wa\.me\/5547992911559\?text=/);
  }
  // Backdrop PRO e Balcão PRO: "a partir de" de src/content/valores.ts; demais produtos seguem "Sob consulta"
  const prices = store.locator('.price b');
  await expect(prices).toHaveCount(7);
  await expect(prices).toHaveText(['R$ 2.399,00', 'R$ 1.899,00', 'Sob consulta', 'Sob consulta', 'Sob consulta', 'Sob consulta', 'Sob consulta']);
  await expect(store.locator('.price__label').first()).toHaveText('A partir de');
  await expect(store.locator('.product__cta').nth(0)).toHaveText('Ver valores e tamanhos');
  await expect(store.locator('.product__cta').nth(0)).toHaveAttribute('href', '/valores/#backdrop');
  await expect(store.locator('.product__cta').nth(1)).toHaveText('Ver valores e opções');
  await expect(store.locator('.product__cta').nth(1)).toHaveAttribute('href', '/valores/#balcao');
  await expect(store.locator('.product__cta').nth(2)).toHaveText('Solicitar orçamento');

  // segunda foto pelo botão (toque) — sem depender de hover
  const first = store.locator('[data-product]').first();
  await first.locator('[data-swap]').dispatchEvent('click');
  await expect(first).toHaveClass(/is-alt/);

  await page.evaluate(async () => { for (const i of document.querySelectorAll<HTMLImageElement>('#store img')) { i.loading = 'eager'; await i.decode().catch(() => {}); } });
  const broken = await page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('#store img')].filter((i) => i.naturalWidth === 0).map((i) => i.currentSrc || i.src));
  expect(broken).toEqual([]);
});
