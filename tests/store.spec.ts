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
    else expect(h).toMatch(/^https:\/\/wa\.me\/5547992911559\?text=/);
  }
  // preços suspensos até a confirmação (src/content/store.json): nenhum valor na vitrine
  const prices = store.locator('.price b');
  await expect(prices).toHaveText(Array(await prices.count()).fill('Sob consulta'));
  await expect(prices).toHaveCount(7);
  await expect(store).not.toContainText('R$');

  // segunda foto pelo botão (toque) — sem depender de hover
  const first = store.locator('[data-product]').first();
  await first.locator('[data-swap]').dispatchEvent('click');
  await expect(first).toHaveClass(/is-alt/);

  await page.evaluate(async () => { for (const i of document.querySelectorAll<HTMLImageElement>('#store img')) { i.loading = 'eager'; await i.decode().catch(() => {}); } });
  const broken = await page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('#store img')].filter((i) => i.naturalWidth === 0).map((i) => i.currentSrc || i.src));
  expect(broken).toEqual([]);
});
