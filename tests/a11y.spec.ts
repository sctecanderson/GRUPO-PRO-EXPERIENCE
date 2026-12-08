import { test, expect, type Page } from '@playwright/test';

/*
 * Auditoria de acessibilidade sem bibliotecas externas (revisão direcionada, referência WCAG 2.2 AA).
 * Não substitui teste com leitor de tela e usuários; cobre o que é verificável automaticamente.
 */

const setPrefs = (page: Page, prefs: Record<string, unknown>) =>
  page.addInitScript((p) => localStorage.setItem('gp-prefs', JSON.stringify(p)), prefs);

test.describe('Acessibilidade', () => {
  test('estrutura: títulos, imagens, nomes acessíveis, rótulos, ids', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => {
      const out: string[] = [];
      const hs = [...document.querySelectorAll<HTMLElement>('h1, h2, h3, h4')].filter((h) => !h.closest('[aria-hidden="true"]'));
      if (hs.filter((h) => h.tagName === 'H1').length !== 1) out.push('h1 deve ser único');
      let prev = 1;
      for (const h of hs) { const l = Number(h.tagName[1]); if (l > prev + 1) out.push(`salto de título h${prev}→h${l}: ${h.textContent?.trim().slice(0, 40)}`); prev = l; }
      document.querySelectorAll('img').forEach((i) => { if (!i.hasAttribute('alt')) out.push(`img sem alt: ${i.src.slice(-40)}`); });
      const name = (el: Element) => (el.getAttribute('aria-label') || el.getAttribute('title') || (el as HTMLElement).innerText || el.querySelector('img[alt]')?.getAttribute('alt') || '').trim();
      document.querySelectorAll('a[href], button').forEach((el) => {
        if (el.closest('[aria-hidden="true"]') || (el as HTMLElement).hidden) return;
        if (!name(el) && !el.getAttribute('aria-labelledby')) out.push(`sem nome acessível: ${el.outerHTML.slice(0, 80)}`);
      });
      document.querySelectorAll('input, select, textarea').forEach((el) => {
        const id = el.id;
        if (!(id && document.querySelector(`label[for="${id}"]`)) && !el.getAttribute('aria-label') && !el.closest('label')) out.push(`campo sem rótulo: ${el.outerHTML.slice(0, 60)}`);
      });
      const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
      ids.filter((id, i) => ids.indexOf(id) !== i).forEach((id) => out.push(`id duplicado: ${id}`));
      if (!document.querySelector('a.skip[href="#conteudo"]') || !document.getElementById('conteudo')) out.push('link "pular para o conteúdo" ausente');
      if (document.documentElement.lang !== 'pt-BR') out.push('lang ausente');
      // decorativos não anunciados continuamente
      if (document.querySelector('[data-speedo]')?.getAttribute('aria-hidden') !== 'true') out.push('velocímetro deveria ser aria-hidden');
      return out;
    });
    expect(r).toEqual([]);
  });

  test('ícones do header: acessibilidade, tema e som vazados (fill: none), sem WhatsApp duplicado no topo', async ({ page }) => {
    const readIcons = () =>
      page.evaluate(() => {
        const read = (sel: string) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const cs = getComputedStyle(el);
          return { fill: cs.fill, stroke: cs.stroke };
        };
        return {
          a11ySvg: read('[data-a11y-toggle] svg'),
          a11yOuterCircle: read('[data-a11y-toggle] svg circle:not(.fill)'),
          a11yHeadCircle: read('[data-a11y-toggle] svg circle.fill'),
          themeSvg: read('[data-theme-toggle] svg'),
          themeShape: read('[data-theme-toggle] svg circle, [data-theme-toggle] svg path'),
          soundSvg: read('[data-sound-toggle] svg'),
          soundPath: read('[data-sound-toggle] svg path'),
          headerWaCount: document.querySelectorAll('.hdr__actions a[data-wa]').length,
        };
      });

    await setPrefs(page, { theme: 'dark' });
    for (const path of ['/', '/valores/']) {
      await page.goto(path);
      await expect(page.locator('[data-a11y-toggle] svg')).toBeVisible();

      for (const theme of ['dark', 'light'] as const) {
        if (theme === 'light') {
          await page.locator('[data-theme-toggle]').click();
          await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
        }
        const icons = await readIcons();
        expect(icons.a11ySvg?.fill, `${path} ${theme} a11y svg fill`).toBe('none');
        expect(icons.a11ySvg?.stroke, `${path} ${theme} a11y svg stroke`).not.toBe('none');
        expect(icons.a11yOuterCircle?.fill, `${path} ${theme} a11y outer circle fill`).toBe('none');
        expect(icons.a11yOuterCircle?.stroke, `${path} ${theme} a11y outer circle stroke`).not.toBe('none');
        expect(icons.a11yHeadCircle?.fill, `${path} ${theme} a11y head circle fill`).not.toBe('none');
        expect(icons.a11yHeadCircle?.stroke, `${path} ${theme} a11y head circle stroke`).toBe('none');
        expect(icons.themeSvg?.fill, `${path} ${theme} theme svg fill`).toBe('none');
        expect(icons.themeSvg?.stroke, `${path} ${theme} theme svg stroke`).not.toBe('none');
        expect(icons.themeShape?.fill, `${path} ${theme} theme shape fill`).toBe('none');
        expect(icons.themeShape?.stroke, `${path} ${theme} theme shape stroke`).not.toBe('none');
        expect(icons.soundSvg?.fill, `${path} ${theme} sound svg fill`).toBe('none');
        expect(icons.soundSvg?.stroke, `${path} ${theme} sound svg stroke`).not.toBe('none');
        expect(icons.soundPath?.fill, `${path} ${theme} sound path fill`).toBe('none');
        expect(icons.headerWaCount, `${path} ${theme} sem atalho WhatsApp no topo`).toBe(0);
      }
    }
  });

  test('botão de tema: exibe MODO ESCURO (lua à direita) e MODO CLARO (sol à esquerda) em 2 linhas por clique e teclado, contraste AA e zero overflow em 375×667', async ({ page }) => {
    const contrastRatio = () =>
      page.evaluate(() => {
        const parse = (c: string) => { const m = c.match(/[\d.]+/g)!.map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
        const lum = (c: { r: number; g: number; b: number }) => {
          const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
          return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
        };
        const btn = document.querySelector<HTMLElement>('[data-theme-toggle]')!;
        const txt = btn.querySelector<HTMLElement>('.hdr__theme-txt')!;
        const fg = parse(getComputedStyle(txt).color);
        const bgRaw = parse(getComputedStyle(btn).backgroundColor);
        const under = document.documentElement.dataset.theme === 'light' ? { r: 240, g: 242, b: 240 } : { r: 11, g: 14, b: 13 };
        const bg = {
          r: bgRaw.r * bgRaw.a + under.r * (1 - bgRaw.a),
          g: bgRaw.g * bgRaw.a + under.g * (1 - bgRaw.a),
          b: bgRaw.b * bgRaw.a + under.b * (1 - bgRaw.a),
        };
        const L1 = lum(fg), L2 = lum(bg);
        return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      });

    const readLayout = () =>
      page.evaluate(() => {
        const knob = document.querySelector<HTMLElement>('[data-theme-toggle] .hdr__theme-knob')!.getBoundingClientRect();
        const label = document.querySelector<HTMLElement>('[data-theme-toggle] .hdr__theme-txt')!.getBoundingClientRect();
        const l1 = document.querySelector<HTMLElement>('[data-theme-toggle] .hdr__theme-l1')!.getBoundingClientRect();
        const l2 = document.querySelector<HTMLElement>('[data-theme-toggle] .hdr__theme-l2')!.getBoundingClientRect();
        return { knobLeft: knob.left, labelLeft: label.left, l1Bottom: l1.bottom, l2Top: l2.top };
      });

    await setPrefs(page, { theme: 'dark' });
    await page.goto('/');
    await page.waitForTimeout(500);

    const btn = page.locator('[data-theme-toggle]');
    const l1 = btn.locator('.hdr__theme-l1');
    const l2 = btn.locator('.hdr__theme-l2');

    // Estado inicial: tema escuro -> MODO / ESCURO em 2 linhas + lua à direita + contraste AA
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(btn).toHaveAttribute('data-theme-state', 'dark');
    await expect(btn).toHaveAttribute('aria-label', 'Ativar tema claro');
    await expect(l1).toHaveText('MODO');
    await expect(l2).toHaveText('ESCURO');
    await expect(btn.locator('svg[data-theme-icon="moon"]')).toBeVisible();
    await expect(btn.locator('svg circle')).toHaveCount(0);
    const darkLayout = await readLayout();
    expect(darkLayout.l2Top, 'MODO / ESCURO em 2 linhas').toBeGreaterThanOrEqual(darkLayout.l1Bottom - 1);
    expect(darkLayout.knobLeft, 'knob à direita no MODO ESCURO').toBeGreaterThan(darkLayout.labelLeft);
    expect(await contrastRatio(), 'contraste MODO ESCURO').toBeGreaterThanOrEqual(4.5);

    // Alternância por clique: tema claro -> MODO / CLARO em 2 linhas + sol à esquerda + contraste AA
    await btn.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(btn).toHaveAttribute('data-theme-state', 'light');
    await expect(btn).toHaveAttribute('aria-label', 'Ativar tema escuro');
    await expect(l1).toHaveText('MODO');
    await expect(l2).toHaveText('CLARO');
    await expect(btn.locator('svg[data-theme-icon="sun"]')).toBeVisible();
    await expect(btn.locator('svg circle')).toHaveCount(1);
    await page.waitForTimeout(350); // aguarda deslize horizontal do círculo
    const lightLayout = await readLayout();
    expect(lightLayout.l2Top, 'MODO / CLARO em 2 linhas').toBeGreaterThanOrEqual(lightLayout.l1Bottom - 1);
    expect(lightLayout.knobLeft, 'knob à esquerda no MODO CLARO').toBeLessThan(lightLayout.labelLeft);
    expect(await contrastRatio(), 'contraste MODO CLARO').toBeGreaterThanOrEqual(4.5);

    // Alternância por teclado (Enter): volta ao escuro e retorna ao claro
    await btn.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(l1).toHaveText('MODO');
    await expect(l2).toHaveText('ESCURO');
    await expect(btn.locator('svg[data-theme-icon="moon"]')).toBeVisible();
    await page.waitForTimeout(350);
    const darkAfterKey = await readLayout();
    expect(darkAfterKey.knobLeft, 'knob volta à direita por Enter').toBeGreaterThan(darkAfterKey.labelLeft);

    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(l1).toHaveText('MODO');
    await expect(l2).toHaveText('CLARO');
    await expect(btn.locator('svg[data-theme-icon="sun"]')).toBeVisible();
    await page.waitForTimeout(350);
    const lightAfterKey = await readLayout();
    expect(lightAfterKey.knobLeft, 'knob volta à esquerda por Enter').toBeLessThan(lightAfterKey.labelLeft);

    // P2 ícones vazados preservados
    const svgStyle = await btn.locator('svg').evaluate((el) => {
      const cs = getComputedStyle(el);
      return { fill: cs.fill, stroke: cs.stroke };
    });
    expect(svgStyle.fill).toBe('none');
    expect(svgStyle.stroke).not.toBe('none');

    // Zero overflow em 375×667 nos dois temas (inclusive com texto 130% + espaçamento)
    await page.setViewportSize({ width: 375, height: 667 });
    for (const theme of ['dark', 'light'] as const) {
      await setPrefs(page, { theme, text: 3, font: true, spacing: true });
      await page.goto('/');
      await page.waitForTimeout(400);
      const metrics = await page.evaluate(() => {
        const b = document.querySelector<HTMLElement>('[data-theme-toggle]')!.getBoundingClientRect();
        const m = document.querySelector<HTMLElement>('[data-menu-btn]')!.getBoundingClientRect();
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          btnRight: Math.round(b.right),
          menuRight: Math.round(m.right),
        };
      });
      expect(metrics.overflow, `overflow 375x667 ${theme}`).toBeLessThanOrEqual(0);
      expect(metrics.btnRight, `themeBtn dentro da tela ${theme}`).toBeLessThanOrEqual(375);
      expect(metrics.menuRight, `menuBtn dentro da tela ${theme}`).toBeLessThanOrEqual(375);
    }
  });

  test('áreas de toque ≥ 24×24 (WCAG 2.5.8)', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'medido no celular');
    await page.goto('/');
    await page.waitForTimeout(800);
    const small: string[] = [];
    for (const id of ['topo', 'store', 'contato']) {
      await page.evaluate((id) => document.getElementById(id)!.scrollIntoView(), id);
      await page.waitForTimeout(900);
      small.push(...(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea')]
        .filter((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.top < innerHeight && r.bottom > 0 && cs.visibility !== 'hidden' && !el.closest('[aria-hidden="true"], [hidden]'); })
        // exceção da norma: links dentro de frase/parágrafo
        .filter((el) => !(el.tagName === 'A' && el.closest('p') && getComputedStyle(el).display === 'inline'))
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width < 24 || r.height < 24; })
        .map((el) => `${el.tagName} ${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)} ${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}`))));
    }
    expect([...new Set(small)]).toEqual([]);
  });

  test('teclado: pular conteúdo, painel, tema e menu', async ({ page }, info) => {
    test.skip(info.project.name === 'mobile', 'teclado físico');
    await page.goto('/');
    await page.waitForTimeout(800);
    await page.keyboard.press('Tab');
    await expect(page.locator('a.skip')).toBeFocused();
    // tema pelo teclado
    await page.locator('[data-theme-toggle]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('[data-theme-toggle]')).toHaveAttribute('aria-label', 'Ativar tema escuro');
    // painel: abre com Enter, foco dentro, Escape fecha e devolve o foco
    await page.locator('[data-a11y-toggle]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#a11y-panel')).toBeVisible();
    expect(await page.evaluate(() => !!document.activeElement?.closest('#a11y-panel'))).toBe(true);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter'); // A+
    await expect(page.locator('[data-size-out]')).toHaveText('115%');
    await page.keyboard.press('Escape');
    await expect(page.locator('#a11y-panel')).toBeHidden();
    await expect(page.locator('[data-a11y-toggle]')).toBeFocused();
    // menu: foco no primeiro item, fundo inerte, Escape devolve o foco
    await page.locator('[data-menu-btn]').focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => !!document.activeElement?.closest('#menu'))).toBe(true);
    expect(await page.evaluate(() => (document.querySelector('main') as HTMLElement).inert)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-menu-btn]')).toBeFocused();
    expect(await page.evaluate(() => (document.querySelector('main') as HTMLElement).inert)).toBe(false);
  });

  test('preferências persistem após recarregar (sem flash)', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(600);
    await page.locator('[data-theme-toggle]').click();
    await page.locator('[data-a11y-toggle]').click();
    for (const k of ['font', 'spacing', 'contrast', 'links', 'cursor']) await page.locator(`[data-pref="${k}"]`).click();
    await page.locator('[data-size="1"]').click();
    await page.reload();
    // aplicado pelo script do <head>, antes dos módulos
    const st = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, fs: document.documentElement.style.fontSize, cls: document.documentElement.className }));
    expect(st.theme).toBe('light');
    expect(st.fs).toBe('115%');
    for (const k of ['font', 'spacing', 'contrast', 'links', 'cursor']) expect(st.cls).toContain(`a11y-${k}`);
    await page.locator('[data-a11y-toggle]').click();
    await expect(page.locator('[data-pref="contrast"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-a11y-restore]').click();
    expect(await page.evaluate(() => document.documentElement.className)).not.toContain('a11y-');
  });

  test('animações desativadas: conteúdo estático e completo; ativadas vencem o sistema', async ({ browser }, info) => {
    const ctx = await browser.newContext({ ...info.project.use, reducedMotion: 'no-preference' });
    const page = await ctx.newPage();
    await setPrefs(page, { motion: 'off' });
    await page.goto('/');
    await page.waitForTimeout(800);
    await expect(page.locator('html')).toHaveClass(/\brm\b/);
    await page.locator('#store').scrollIntoViewIfNeeded();
    await expect(page.locator('#store .price b').first()).toHaveText('R$ 2.399,00');
    await expect(page.locator('.station h3').first()).toBeVisible();
    expect(await page.locator('[data-stat="1"] .sr').textContent()).toContain('23.847');
    await ctx.close();
    // sistema pede movimento reduzido, visitante escolhe "Ativadas"
    const ctx2 = await browser.newContext({ ...info.project.use, reducedMotion: 'reduce' });
    const p2 = await ctx2.newPage();
    await setPrefs(p2, { motion: 'on' });
    await p2.goto('/');
    await p2.waitForTimeout(600);
    await expect(p2.locator('html')).not.toHaveClass(/\brm\b/);
    await ctx2.close();
  });

  for (const reduced of ['reduce', 'no-preference'] as const) {
    test(`animações: padrão "Ativadas" e escolha salva (sistema: ${reduced})`, async ({ browser }, info) => {
      const ctx = await browser.newContext({ ...info.project.use, reducedMotion: reduced });
      const page = await ctx.newPage();
      const html = page.locator('html');
      const rm = /\brm\b/;
      const checked = (v: string) => expect(page.locator(`[data-motion-set="${v}"]`)).toHaveAttribute('aria-checked', 'true');
      const open = () => page.locator('[data-a11y-toggle]').click();
      const choose = async (v: string) => { await page.locator(`[data-motion-set="${v}"]`).click(); await page.waitForLoadState('load'); await expect(page.locator('#a11y-panel')).toBeVisible(); };
      // primeiro acesso: animações ativas nas três páginas, mesmo com movimento reduzido no sistema
      for (const path of ['/404.html', '/privacidade.html', '/']) {
        await page.goto(path);
        await expect(html, path).not.toHaveClass(rm);
      }
      await open();
      await checked('on');
      // Desativadas: salva e permanece após recarregar
      await choose('off');
      await expect(html).toHaveClass(rm);
      await page.reload();
      await expect(html).toHaveClass(rm);
      await open();
      await checked('off');
      // Automático: segue o sistema e permanece
      await choose('auto');
      await page.reload();
      if (reduced === 'reduce') await expect(html).toHaveClass(rm); else await expect(html).not.toHaveClass(rm);
      await open();
      await checked('auto');
      // Restaurar padrões volta a "Ativadas"
      await page.locator('[data-a11y-restore]').click();
      await page.waitForLoadState('load');
      await expect(page.locator('#a11y-panel')).toBeVisible();
      await checked('on');
      await expect(html).not.toHaveClass(rm);
      await ctx.close();
    });
  }

  for (const theme of ['dark', 'light'] as const) {
    test(`contraste AA (${theme})`, async ({ page }, info) => {
      test.skip(info.project.name === 'laptop', 'mesmo CSS do desktop');
      await setPrefs(page, { theme });
      await page.goto('/');
      await page.waitForTimeout(800);
      const fails: string[] = [];
      for (const id of ['portfolio', 'store', 'tabela', 'sobre', 'contato']) {
        await page.evaluate((id) => document.getElementById(id)!.scrollIntoView(), id);
        await page.waitForTimeout(1100);
        fails.push(...(await page.evaluate((sec) => {
          const parse = (c: string) => { const m = c.match(/[\d.]+/g)!.map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
          const lum = (c: { r: number; g: number; b: number }) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
          const bgOf = (el: Element | null): { r: number; g: number; b: number } | null => {
            for (let e = el; e; e = e.parentElement) {
              const cs = getComputedStyle(e);
              if (cs.backgroundImage !== 'none' && !cs.backgroundImage.includes('gradient')) return null; // foto
              const c = parse(cs.backgroundColor);
              if (c.a > 0.9) return c;
              // degradê sem cor de fundo: primeira parada opaca
              const stop = (cs.backgroundImage.match(/rgba?\([^)]*\)/g) ?? []).map(parse).find((s) => s.a > 0.9);
              if (stop) return stop;
            }
            return { r: 11, g: 14, b: 13 };
          };
          const out: string[] = [];
          const root = document.getElementById(sec)!;
          root.querySelectorAll<HTMLElement>('h2, h3, p, li, a, button, label, small, dt, dd, span, b').forEach((el) => {
            if (el.closest('[aria-hidden="true"], [hidden], .reg-ghost') || !el.offsetParent) return;
            const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
            if (!own) return;
            const r = el.getBoundingClientRect();
            if (r.bottom < 0 || r.top > innerHeight || r.width === 0) return;
            const cs = getComputedStyle(el);
            if (Number(cs.opacity) < 0.99) return; // em animação
            const fg = parse(cs.color); const bg = bgOf(el);
            if (!bg) return;
            const fgc = { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) };
            const L1 = lum(fgc), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
            const size = parseFloat(cs.fontSize); const bold = Number(cs.fontWeight) >= 700;
            const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
            if (ratio < need) out.push(`${sec}: "${el.textContent!.trim().slice(0, 30)}" ${ratio.toFixed(2)} < ${need}`);
          });
          return out;
        }, id)));
      }
      console.log(`[contraste ${theme} ${info.project.name}] ${fails.length ? fails.join(' | ') : 'sem falhas'}`);
      expect([...new Set(fails)]).toEqual([]);
    });
  }
});

// Sem rolagem horizontal com texto ampliado (130%), fonte de leitura e espaçamento, nos dois temas
const VIEWPORTS: [string, number, number][] = [
  ['1920x1080', 1920, 1080], ['1440x900', 1440, 900], ['1366x768', 1366, 768], ['1280x720', 1280, 720],
  ['tablet-768x1024', 768, 1024], ['android-412x915', 412, 915], ['iphone-se-375x667', 375, 667],
];
test.describe('Texto ampliado sem quebra de layout', () => {
  for (const [name, w, h] of VIEWPORTS) {
    test(name, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'viewports definidos no próprio teste');
      test.setTimeout(120000);
      await page.setViewportSize({ width: w, height: h });
      for (const theme of ['dark', 'light']) {
        await setPrefs(page, { theme, text: 3, font: true, spacing: true });
        await page.goto('/');
        await page.waitForTimeout(700);
        const over: string[] = [];
        for (const id of ['topo', 'envelopamento', 'servicos', 'portfolio', 'eventos', 'tabela', 'store', 'sobre', 'contato']) {
          await page.evaluate((id) => document.getElementById(id)!.scrollIntoView(), id);
          await page.waitForTimeout(350);
          const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          if (ov > 0) over.push(`${id}: +${ov}px`);
        }
        expect(over, `${theme} ${name}`).toEqual([]);
      }
    });
  }
});
