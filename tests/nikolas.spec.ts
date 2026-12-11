import { test, expect } from '@playwright/test';

// Página /nikolas/: mesma página e mesmo código da /rodrigo/ (testada em rodrigo.spec.ts), com outro vendedor
const WA = 'https://wa.me/5547992911559?text=';

test('nikolas: nome certo em tudo e imagens carregando', async ({ page }) => {
  await page.goto('/nikolas');
  await expect(page).toHaveURL(/\/nikolas\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Oi, sou o Nikolas. Vamos montar seu espaço?');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /og-nikolas\.jpg$/);
  // texto visível e descrições de imagem não podem citar o outro vendedor
  expect(await page.locator('body').innerText()).not.toMatch(/Rodrigo/i);
  expect(await page.locator('img[alt*="Rodrigo"]').count()).toBe(0);
  const broken = await page.locator('img').evaluateAll(async (imgs) => {
    const list = imgs as HTMLImageElement[];
    await Promise.all(list.map((i) => { i.loading = 'eager'; return i.decode().catch(() => {}); }));
    return list.filter((i) => !i.naturalWidth).map((i) => i.src);
  });
  expect(broken).toEqual([]);
});

test('nikolas: toda mensagem chama o Nikolas, cita o produto e não leva Ref', async ({ page }) => {
  await page.goto('/nikolas/');
  const check = async () => {
    const hrefs = await page.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    for (const h of hrefs) {
      if (!h.startsWith(WA)) { expect(h).toMatch(/^#[a-z]+$/); continue; }
      const m = decodeURIComponent(h.slice(WA.length));
      expect(m).toContain('Olá, Nikolas!');
      expect(m).toMatch(/Backdrop|Balcão/);
      expect(m).not.toContain('Ref:');
    }
  };
  await check();
  for (const pack of ['combo', 'backdrop', 'balcao']) {
    await page.locator(`[data-pacote="${pack}"]`).click();
    await check();
  }
  await expect(page.locator('[data-cta]')).toHaveText('Quero o Balcão PRO');
});
