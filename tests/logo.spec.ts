import { test, expect, type Page } from '@playwright/test';

// A logo acompanha o tema ativo: verde (escuro), preta (claro), branca (escuro + alto contraste)
const visible = (page: Page, scope: string) =>
  page.evaluate((scope) => [...document.querySelectorAll<HTMLImageElement>(`${scope} img.logo`)]
    .filter((i) => getComputedStyle(i).display !== 'none')
    .map((i) => { const r = i.getBoundingClientRect(); return { v: i.className.split('--')[1], w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), ok: i.complete && i.naturalWidth === 525 }; }), scope);

async function expectLogo(page: Page, scope: string, variant: string, box?: { w: number; h: number; x: number }) {
  await expect.poll(async () => (await visible(page, scope)).map((l) => `${l.v}:${l.ok}`)).toEqual([`${variant}:true`]);
  const [l] = await visible(page, scope);
  if (box) expect({ w: l.w, h: l.h, x: l.x }).toEqual(box);
  return { w: l.w, h: l.h, x: l.x };
}

test('logo troca na hora com tema e alto contraste, e persiste', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(800);
  const box = await expectLogo(page, '.hdr__logo', 'verde');
  await page.locator('[data-theme-toggle]').click();
  await expectLogo(page, '.hdr__logo', 'preta', box); // mesmo tamanho e posição
  await page.locator('[data-a11y-toggle]').click();
  await page.locator('[data-pref="contrast"]').click();
  await expectLogo(page, '.hdr__logo', 'preta', box); // claro + alto contraste
  await page.locator('[data-theme-set="dark"]').click();
  await expectLogo(page, '.hdr__logo', 'branca', box); // escuro + alto contraste
  await page.reload();
  await expectLogo(page, '.hdr__logo', 'branca', box);
  await page.locator('#contato').scrollIntoViewIfNeeded();
  await page.locator('.ftr__brand').scrollIntoViewIfNeeded();
  await expectLogo(page, '.ftr__brand', 'branca');
});

for (const [name, prefs, variant] of [
  ['escuro', { theme: 'dark' }, 'verde'],
  ['claro', { theme: 'light' }, 'preta'],
  ['contraste-escuro', { theme: 'dark', contrast: true }, 'branca'],
  ['contraste-claro', { theme: 'light', contrast: true }, 'preta'],
] as const) {
  test(`logo em header, menu, footer e 404 (${name})`, async ({ page }, info) => {
    await page.addInitScript((p) => localStorage.setItem('gp-prefs', JSON.stringify(p)), prefs);
    const shot = `tests/screens/logo-${info.project.name}-${name}`;
    await page.goto('/');
    await page.waitForTimeout(1200);
    await expectLogo(page, '.hdr__logo', variant);
    await page.screenshot({ path: `${shot}-1-header.png` });
    await page.locator('[data-menu-btn]').click();
    await page.waitForTimeout(900);
    await expectLogo(page, '.hdr__logo', variant);
    await page.screenshot({ path: `${shot}-2-menu.png` });
    await page.keyboard.press('Escape');
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1200);
    await expectLogo(page, '.ftr__brand', variant);
    await page.locator('.ftr__brand').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${shot}-3-footer.png` });
    await page.goto('/404.html');
    await page.waitForTimeout(2800);
    await expectLogo(page, '.nf__top', variant);
    await page.screenshot({ path: `${shot}-4-404.png` });
  });
}
