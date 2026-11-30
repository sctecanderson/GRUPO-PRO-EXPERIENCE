import { test, expect, type Page } from '@playwright/test';

const SHOTS = 'tests/screens';

/** '[data-road]' mira a pista aprovada (depois da abertura); 'intro' mira a abertura da pista (0→1) */
async function scrollToFrac(page: Page, selector: string, frac: number) {
  await page.evaluate(([sel, f]) => {
    const el = document.querySelector<HTMLElement>(sel === 'intro' ? '[data-road]' : (sel as string))!;
    const range = el.offsetHeight - innerHeight;
    const ifr = Number(el.dataset.introFrac ?? 0);
    const g = sel === 'intro' ? (f as number) * ifr : sel === '[data-road]' ? ifr + (f as number) * (1 - ifr) : (f as number);
    window.scrollTo(0, el.offsetTop + range * g);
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
      // cilindro (faixa alongada): a base nunca aparece; o topo (ponta natural do rolo) só aparece enquanto ele sobe
      const core = document.querySelector<HTMLElement>('[data-roll-core]')!.getBoundingClientRect();
      if (core.bottom < innerHeight) out.push(`base do cilindro visível bottom=${core.bottom.toFixed(0)}`);
      if (rr.left > -innerWidth && core.top > 0 && core.top + core.height * 0.5 < innerHeight * 0.75) out.push(`cilindro não cobre a altura top=${core.top.toFixed(0)}`);
    }
    return out;
  });
}

const STEPS: [string, number, string][] = [
  ['[data-hero]', 0.6, '02-hero-zoom'],
  ['[data-wrap]', 0.053, '03-faixa-sobe-carro-entra'],
  ['[data-wrap]', 0.12, '03b-nossos-servicos'],
  ['[data-wrap]', 0.185, '04-texto-saindo'],
  ['[data-wrap]', 0.28, '05-mao-entrando'],
  ['[data-wrap]', 0.48, '06-aplicacao-meio'],
  ['[data-wrap]', 0.64, '07-aplicacao-concluida'],
  ['[data-wrap]', 0.69, '08-mao-saindo'],
  ['[data-wrap]', 0.8, '09-branco-preto-subindo'],
  ['[data-wrap]', 0.999, '10-pose-de-passagem'],
  ['intro', 0.1, '10b-sua-marca-faixa-preta'],
  ['intro', 0.25, '10c-servicos-realizados'],
  ['intro', 0.42, '10d-contador-anos'],
  ['intro', 0.57, '10e-contador-trabalhos'],
  ['intro', 0.71, '10f-do-adesivo-a-fachada'],
  ['intro', 0.86, '10g-vista-3-4'],
  ['intro', 0.97, '10h-pista-horizontal'],
  ['[data-road]', 0.03, '10i-curva-entrando'],
  ['[data-road]', 0.05, '11-curva-para-baixo'],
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
    await scrollToFrac(page, '[data-wrap]', 0.48);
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
    // o padrão do site é "Ativadas": seguir o sistema é a escolha "Automático"
    await page.addInitScript(() => localStorage.setItem('gp-prefs', JSON.stringify({ motion: 'auto' })));
    await page.goto('/');
    await page.waitForTimeout(800);
    await expect(page.locator('html')).toHaveClass(/rm/);
    await page.locator('[data-road]').scrollIntoViewIfNeeded();
    await expect(page.locator('.station h3').first()).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/${info.project.name}-20-reduced-servicos.png`, fullPage: false });
    await ctx.close();
  });
});

test.describe('Velocímetro', () => {
  test('acompanha a rolagem e volta a 00 quando para', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(1500);
    await scrollToFrac(page, 'intro', 0.05); // carro lateral andando na abertura da pista
    const speedo = page.locator('[data-speedo]');
    await expect(speedo).toHaveClass(/is-on/);
    let peak = 0;
    for (let i = 0; i < 25; i++) {
      await page.mouse.wheel(0, 60);
      await page.waitForTimeout(50);
      peak = Math.max(peak, Number(await page.locator('[data-speedo-val]').innerText()));
    }
    expect(peak).toBeGreaterThan(10);
    await page.waitForTimeout(3500);
    await expect(page.locator('[data-speedo-val]')).toHaveText('00');
    // some antes do carro (hero) e depois da pista (galeria)
    await scrollToFrac(page, '[data-hero]', 0.2);
    await expect(speedo).not.toHaveClass(/is-on/);
    await scrollToFrac(page, '[data-road]', 0.95);
    await expect(speedo).not.toHaveClass(/is-on/);
  });
});
