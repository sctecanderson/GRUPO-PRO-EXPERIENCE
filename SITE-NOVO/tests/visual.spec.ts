import { test, expect, type Page } from '@playwright/test';

const SHOTS = 'tests/screens';

async function scrollToFrac(page: Page, selector: string, frac: number) {
  await page.evaluate(([sel, f]) => {
    const el = document.querySelector<HTMLElement>(sel as string)!;
    const range = el.offsetHeight - innerHeight;
    window.scrollTo(0, el.offsetTop + range * (f as number));
  }, [selector, frac] as const);
  await page.waitForTimeout(1400); // scrub 0.7 + lenis assentarem
}

/** Recorte do braço: a borda esquerda da foto da espátula e a direita da foto do rolo devem ficar fora da tela */
async function cutEdgesHidden(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    const sq = document.querySelector<HTMLElement>('[data-squeegee]')!;
    const r = sq.getBoundingClientRect();
    if (getComputedStyle(sq).visibility === 'visible' && r.left > 1 && r.top < innerHeight && r.bottom > 0) out.push(`espátula left=${r.left.toFixed(0)}`);
    const roll = document.querySelector<HTMLElement>('[data-roll]')!;
    const rr = roll.getBoundingClientRect();
    if (getComputedStyle(roll).visibility === 'visible' && rr.top < innerHeight) {
      if (rr.right < innerWidth - 1) out.push(`rolo right=${rr.right.toFixed(0)}`);
      if (rr.bottom < innerHeight + 1) out.push(`rolo base visível bottom=${rr.bottom.toFixed(0)}`);
    }
    return out;
  });
}

const STEPS: [string, number, string][] = [
  ['[data-hero]', 0.6, '02-hero-zoom'],
  ['[data-wrap]', 0.1, '03-carro-apresentacao'],
  ['[data-wrap]', 0.2, '04-texto-saindo'],
  ['[data-wrap]', 0.31, '05-mao-entrando'],
  ['[data-wrap]', 0.52, '06-aplicacao-meio'],
  ['[data-wrap]', 0.705, '07-aplicacao-concluida'],
  ['[data-wrap]', 0.76, '08-mao-saindo'],
  ['[data-wrap]', 0.86, '09-carro-envelopado'],
  ['[data-wrap]', 0.95, '10-carro-partindo'],
  ['[data-road]', 0.05, '11-camera-sobe-pista'],
  ['[data-road]', 0.11, '12-carro-na-pista'],
  ['[data-road]', 0.3, '13-servicos-a'],
  ['[data-road]', 0.55, '14-servicos-b'],
  ['[data-road]', 0.8, '15-chegada-sede'],
  ['[data-road]', 0.86, '16-rolo-subindo'],
  ['[data-road]', 0.9, '16b-rolo-entrada'],
  ['[data-road]', 0.94, '17-rolo-meio'],
  ['[data-road]', 0.999, '18-rolo-final'],
];

test.describe('Entrega 1b: veículo, pista e rolo', () => {
  test('sequência completa + volta', async ({ page }, info) => {
    const errors: string[] = [];
    const cuts: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2200);
    const p = info.project.name;
    await page.screenshot({ path: `${SHOTS}/${p}-01-hero.png` });

    for (const [sel, f, name] of STEPS) {
      await scrollToFrac(page, sel, f);
      await page.screenshot({ path: `${SHOTS}/${p}-${name}.png` });
      for (const c of await cutEdgesHidden(page)) cuts.push(`${name}: ${c}`);
    }

    // rolagem reversa: rolo volta, aplicação volta a meio caminho
    await scrollToFrac(page, '[data-road]', 0.94);
    await scrollToFrac(page, '[data-wrap]', 0.52);
    await page.screenshot({ path: `${SHOTS}/${p}-19-reverso-aplicacao.png` });
    const clip = await page.locator('[data-car-wrapped]').evaluate((e) => (e as HTMLElement).style.clipPath);
    const right = parseFloat(clip.split(' ')[1]);
    expect(right).toBeGreaterThan(20);
    expect(right).toBeLessThan(80);
    await scrollToFrac(page, '[data-hero]', 0);
    await expect(page.locator('.hero__copy')).toHaveCSS('opacity', '1');

    expect(cuts, 'recorte do braço visível').toEqual([]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const was = await page.locator('a[data-wa]').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
    for (const h of was) expect(h).toMatch(/^https:\/\/wa\.me\/5547992911559\?text=/);
    expect(errors).toEqual([]);
  });

  test('menu abre e fecha', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(1500);
    await page.locator('[data-menu-btn]').click();
    await page.waitForTimeout(900);
    await expect(page.locator('[data-menu]')).toHaveClass(/is-open/);
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-menu-btn]')).toHaveAttribute('aria-expanded', 'false');
  });

  test('prefers-reduced-motion: conteúdo estático e visível', async ({ browser }, info) => {
    const ctx = await browser.newContext({ ...info.project.use, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto('/');
    await page.waitForTimeout(800);
    await expect(page.locator('html')).toHaveClass(/rm/);
    await page.locator('[data-road]').scrollIntoViewIfNeeded();
    await expect(page.locator('.station h3').first()).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/${info.project.name}-20-reduced-servicos.png`, fullPage: false });
    await ctx.close();
  });
});
