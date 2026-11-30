import { test, expect } from '@playwright/test';

// Troca de largura (desktop → celular) não pode tirar as paradas de serviço da pista
test('paradas da pista sobrevivem à troca de breakpoint', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.waitForTimeout(1200);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('[data-road]')!;
    const ifr = Number(el.dataset.introFrac ?? 0); // 30% da pista aprovada (depois da abertura)
    window.scrollTo(0, el.offsetTop + (el.offsetHeight - innerHeight) * (ifr + 0.3 * (1 - ifr)));
  });
  await page.waitForTimeout(1500);
  expect(await page.locator('[data-world] [data-stations]').count()).toBe(1);
  const visible = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-station]')].some((s) => {
      const r = s.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    }),
  );
  expect(visible).toBe(true);
  await page.screenshot({ path: 'tests/screens/breakpoint-mobile-servicos.png' });
});
