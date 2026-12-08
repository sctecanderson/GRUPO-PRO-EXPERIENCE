import { test, expect } from '@playwright/test';

const ITEMS = [
  { label: 'Início', id: 'inicio' },
  { label: 'Serviços', id: 'servicos' },
  { label: 'Portfólio', id: 'portfolio' },
  { label: 'STORE', id: 'store' },
  { label: 'Eventos', id: 'eventos' },
  { label: 'Sobre', id: 'sobre' },
  { label: 'Contato', id: 'contato' },
];

test.describe('Navegação mobile por toque e botão VER MONTAGEM', () => {
  test('menu mobile: todos os 7 links ficam acima do banner de cookies e chegam ao destino exato na Home (375×667)', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'Fluxo touch mobile');
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');

    for (const item of ITEMS) {
      if (item.id === 'inicio') {
        await page.evaluate(() => window.scrollTo(0, 1400));
        await page.waitForTimeout(150);
        await page.evaluate(() => window.scrollTo(0, 1250));
        await page.waitForTimeout(350);
      } else {
        // se o header recolheu após descer para a seção anterior, um leve movimento para cima o reexibe
        await page.evaluate(() => { if (window.scrollY > 160) window.scrollTo(0, Math.max(0, window.scrollY - 120)); });
        await page.waitForTimeout(450);
      }

      await page.locator('[data-menu-btn]').tap();
      await page.waitForTimeout(550);

      // garante que o menu aberto está acima do banner de cookies e nenhum elemento bloqueia o link
      const blocked = await page.evaluate((id) => {
        const a = document.querySelector(`.menu__nav a[href="#${id}"]`);
        if (!a) return 'NOT_FOUND';
        const r = a.getBoundingClientRect();
        const top = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
        return top && !a.contains(top) && top !== a ? `${top.tagName}.${top.className}` : null;
      }, item.id);
      expect(blocked, `link ${item.label} não pode ficar coberto`).toBeNull();

      await page.locator(`.menu__nav a[href="#${item.id}"]`).tap();
      await page.waitForTimeout(1150);

      const pos = await page.evaluate((id) => {
        const menu = document.querySelector('[data-menu]');
        const el = document.getElementById(id)!;
        return {
          menuHidden: menu?.hasAttribute('hidden'),
          scrollY: Math.round(window.scrollY),
          targetTop: Math.round(el.getBoundingClientRect().top),
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
        };
      }, item.id);

      expect(pos.menuHidden, `${item.label} deve fechar o menu`).toBe(true);
      expect(pos.overflowX, `${item.label} sem overflow horizontal`).toBe(0);
      if (item.id === 'inicio') {
        expect(pos.scrollY, 'Início volta ao topo').toBeLessThanOrEqual(20);
      } else {
        expect(Math.abs(pos.targetTop), `${item.label} chega à seção`).toBeLessThanOrEqual(80);
      }
    }
  });

  test('menu mobile em /valores/: link institucional retorna à Home na seção correta', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'Fluxo touch mobile');
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/valores/');

    await page.locator('[data-menu-btn]').tap();
    await page.waitForTimeout(550);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle' }),
      page.locator('.menu__nav a[href="/#contato"]').tap(),
    ]);
    await page.waitForTimeout(400);

    const pos = await page.evaluate(() => ({
      path: location.pathname,
      hash: location.hash,
      top: Math.round(document.getElementById('contato')!.getBoundingClientRect().top),
    }));
    expect(pos.path).toBe('/');
    expect(pos.hash).toBe('#contato');
    expect(Math.abs(pos.top)).toBeLessThanOrEqual(80);
  });

  test('Backdrop PRO: CTA único VEJA COMO MONTAR em destaque, abre o vídeo e funciona em 375×667, 390×844 e 412×915', async ({ page }, info) => {
    const viewports = info.project.name === 'mobile'
      ? [{ width: 375, height: 667 }, { width: 390, height: 844 }, { width: 412, height: 915 }]
      : [{ width: 1440, height: 900 }];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.goto('/');
      await page.evaluate(() => {
        const el = document.getElementById('eventos')!;
        window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + 320);
      });
      await page.waitForTimeout(450);

      // exatamente 1 CTA no bloco (sem "Ver modelos e tamanhos")
      await expect(page.locator('[data-event-ctas] > *')).toHaveCount(1);
      await expect(page.locator('[data-event-ctas] a[href="#tabela"]')).toHaveCount(0);

      const videoBtn = page.locator('[data-video-open]');
      await expect(videoBtn).toBeVisible();
      await expect(videoBtn).toHaveClass(/btn--destaque/);
      await expect(videoBtn).toHaveClass(/btn--pulsa/);
      await expect(videoBtn).toHaveAttribute('aria-label', 'Veja como montar o Backdrop PRO');
      await expect(videoBtn.locator('.event__video-txt')).toBeVisible();
      await expect(videoBtn.locator('.event__video-txt')).toHaveText('VEJA COMO MONTAR');

      const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflowX, `sem overflow em ${vp.width}x${vp.height}`).toBe(0);

      await videoBtn.click();
      const dialog = page.locator('[data-video]');
      await expect(dialog).toBeVisible();
      await page.locator('[data-video-close]').click();
      await expect(dialog).toBeHidden();
    }
  });
});
