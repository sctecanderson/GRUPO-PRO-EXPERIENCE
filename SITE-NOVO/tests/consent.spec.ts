import { test, expect } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('aviso de cookies: aparece na 1ª visita, grava a escolha e reabre pelo footer; nenhum pixel carrega', async ({ page }) => {
  const thirdParty: string[] = [];
  page.on('request', (r) => { if (/googletagmanager|facebook|clarity\.ms|doubleclick/.test(r.url())) thirdParty.push(r.url()); });
  await page.goto('/');
  const box = page.getByRole('region', { name: 'Preferências de cookies' });
  await expect(box).toBeVisible();
  await page.getByRole('button', { name: 'Personalizar' }).click();
  await page.getByLabel(/Medição/).check();
  await page.getByRole('button', { name: 'Salvar preferências' }).click();
  await expect(box).toBeHidden();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('gp-consent-v1')!));
  expect(saved.analytics).toBe(true);
  expect(saved.marketing).toBe(false);
  await page.reload();
  await expect(box).toBeHidden();
  await page.locator('[data-consent-open]').click();
  await expect(box).toBeVisible();
  await expect(page.getByLabel(/Medição/)).toBeChecked();
  expect(thirdParty, 'fora do domínio de produção nenhum pixel deve carregar').toEqual([]);
});
