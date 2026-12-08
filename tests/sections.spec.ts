import { test, expect, type Page } from '@playwright/test';

const SHOTS = 'tests/screens';

async function at(page: Page, selector: string, frac = 0) {
  await page.evaluate(([sel, f]) => {
    const el = document.querySelector<HTMLElement>(sel as string)!;
    const range = Math.max(0, el.offsetHeight - innerHeight);
    window.scrollTo(0, el.offsetTop + range * (f as number));
  }, [selector, frac] as const);
  await page.waitForTimeout(1300);
}

test.describe('Entrega 2: galeria, eventos, store, tabela, #SOMOSPRO, contato, footer', () => {
  test('capturas e erros', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const p = info.project.name;
    const steps: [string, number, string][] = [
      ['[data-gallery]', 0, '21-galeria-inicio'],
      ['[data-gallery]', 0.6, '22-galeria-meio'],
      ['[data-event]', 0.08, '23-backdrop-fechado'],
      ['[data-event]', 0.35, '24-backdrop-abrindo'],
      ['[data-event]', 0.58, '25-backdrop-travas'],
      ['[data-event]', 0.99, '26-backdrop-tecido'],
      ['#tabela', 0, '27-tabela'],
      ['#store', 0, '28-store'],
      ['#sobre', 0.55, '29-somospro'],
      ['#contato', 0, '30-contato'],
      ['.ftr', 0, '31-footer'],
    ];
    for (const [sel, f, name] of steps) {
      await at(page, sel, f);
      await page.screenshot({ path: `${SHOTS}/${p}-${name}.png` });
    }
    const order = await page.evaluate(() => ['#eventos', '#tabela', '#store'].map((id) => document.querySelector<HTMLElement>(id)!.offsetTop));
    expect(order[0]).toBeLessThan(order[1]);
    expect(order[1]).toBeLessThan(order[2]);
    const htmlBg = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
    expect(htmlBg).toBe('rgb(11, 14, 13)');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test('galeria: filtro e lightbox (teclado)', async ({ page }) => {
    await page.goto('/');
    await at(page, '[data-gallery]', 0);
    await page.getByRole('button', { name: /^Letreiros/ }).click();
    await expect(page.locator('.g-item')).toHaveCount(3);
    await page.waitForTimeout(1200); // a trilha termina de deslizar após o filtro (~0,8s); clicar antes faz o Playwright rolar e o foco devolver a página
    await page.locator('.g-item__btn').first().click();
    await expect(page.locator('[data-lightbox]')).toHaveAttribute('open', '');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('[data-lb-cap]')).toContainText('2 / 3');
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-lightbox]')).not.toHaveAttribute('open', '');
  });

  test('tabela: combo com balcão calcula os 5 modelos oficiais, composição, economia e quantidade', async ({ page }) => {
    await page.goto('/');
    await at(page, '#tabela', 0);
    await page.getByRole('tab', { name: 'Combo com Balcão' }).click();

    const expected = [
      { id: '150', backdrop: 'R$\u00a02.399,00', combo: 'R$\u00a04.098,00', total2: 'R$\u00a08.196,00' },
      { id: '225', backdrop: 'R$\u00a02.999,00', combo: 'R$\u00a04.698,00', total2: 'R$\u00a09.396,00' },
      { id: '300', backdrop: 'R$\u00a03.499,00', combo: 'R$\u00a05.198,00', total2: 'R$\u00a010.396,00' },
      { id: '375', backdrop: 'R$\u00a04.299,00', combo: 'R$\u00a05.998,00', total2: 'R$\u00a011.996,00' },
      { id: '450', backdrop: 'R$\u00a04.799,00', combo: 'R$\u00a06.498,00', total2: 'R$\u00a012.996,00' },
    ];

    // nenhuma linha da aba Combo exibe "Sob consulta"
    await expect(page.locator('#pricing-panel')).not.toContainText('Sob consulta');

    for (const item of expected) {
      await expect(page.locator(`[data-row="${item.id}"] .row__price`)).toHaveText(item.combo);
      await page.locator(`[data-row="${item.id}"]`).click();
      const breakdown = page.locator('[data-combo-breakdown]');
      await expect(breakdown).toContainText(`Backdrop PRO ${item.id}`);
      await expect(breakdown).toContainText(item.backdrop);
      await expect(breakdown).toContainText('Balcão PRO (no combo)');
      await expect(breakdown).toContainText('R$\u00a01.699,00');
      await expect(breakdown).toContainText('Total do combo à vista');
      await expect(breakdown).toContainText(item.combo);
      await expect(page.locator('[data-combo-save]')).toContainText('Economia de R$\u00a0200,00');
      await expect(page.locator('[data-combo-save]')).toContainText('R$\u00a01.899,00');
      await expect(page.locator('.quote__price')).toContainText(item.combo);
      await expect(page.locator('.quote__total')).toHaveText(`Total à vista: ${item.combo}`);
    }

    // quantidade 2 no PRO 450 atualiza total e preserva mensagem/identificador do WhatsApp
    await page.getByRole('button', { name: 'Aumentar quantidade' }).click();
    await expect(page.locator('.quote__total')).toHaveText('Total à vista: R$\u00a012.996,00');
    await expect(page.locator('[data-combo-save]')).toContainText('Economia total: R$\u00a0400,00');
    const href = await page.locator('.quote__cta').getAttribute('href');
    expect(decodeURIComponent(href!)).toContain('Backdrop PRO + Balcão PRO 450 × 225 cm, quantidade 2');

    // linha Backdrop PRO: preço à vista da fonte única (src/content/valores.ts)
    await page.getByRole('tab', { name: 'Backdrop PRO' }).click();
    await expect(page.locator('[data-row="300"] .row__price')).toHaveText('R$\u00a03.499,00');
  });

  test('contato: seção original preservada e âncoras (header, menu e rodapé) chegam a #contato', async ({ page }, info) => {
    await page.goto('/');
    await page.waitForTimeout(800);

    // posicionamento: #sobre < #contato < footer (sem duplicar seção nem formulário)
    const order = await page.evaluate(() => [
      document.querySelector<HTMLElement>('#sobre')!.offsetTop,
      document.querySelector<HTMLElement>('#contato')!.offsetTop,
      document.querySelector<HTMLElement>('.ftr')!.offsetTop,
    ]);
    expect(order[0]).toBeLessThan(order[1]);
    expect(order[1]).toBeLessThan(order[2]);
    await expect(page.locator('#contato')).toHaveCount(1);
    await expect(page.locator('[data-form]')).toHaveCount(1);

    // visual original preservado: fundo verde principal + título original
    await expect(page.locator('#contact-title')).toHaveText('Vamos colocar sua marca na rua.');
    const bg = await page.locator('#contato').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).toBe('rgb(92, 229, 187)');

    // links no rodapé apontam para #contato
    await expect(page.locator('[data-ftr-brands] a[href="#contato"]')).toHaveCount(1);
    await expect(page.locator('[data-ftr-contact] a[href="#contato"]')).toHaveCount(1);

    // navegação pelo menu (desktop: header nav; mobile: menu completo) chega à seção original
    if (info.project.name === 'mobile') {
      await page.locator('[data-menu-btn]').click();
      await page.waitForTimeout(700);
      const link = page.locator('[data-menu-nav] a[href="#contato"]');
      await expect(link).toHaveCount(1);
      await link.click();
    } else {
      const link = page.locator('[data-nav] a[href="#contato"]');
      await expect(link).toHaveText('Contato');
      await link.click();
    }
    await page.waitForTimeout(1800);
    const titleBox = await page.locator('#contact-title').boundingBox();
    expect(titleBox).not.toBeNull();
    expect(titleBox!.y).toBeGreaterThanOrEqual(0);
    expect(titleBox!.y).toBeLessThan(400);

    // em /valores/, header, menu e rodapé apontam para /#contato
    await page.goto('/valores/');
    await expect(page.locator('[data-nav] a[href="/#contato"]')).toHaveCount(1);
    await expect(page.locator('[data-menu-nav] a[href="/#contato"]')).toHaveCount(1);
    await expect(page.locator('[data-ftr-contact] a[href="/#contato"]')).toHaveCount(1);
  });

  test('contato: validação e WhatsApp; voltar ao topo; privacidade', async ({ page, context }) => {
    await page.goto('/');
    await at(page, '#contato', 0);
    await page.getByRole('button', { name: /Enviar pelo WhatsApp/ }).click();
    await expect(page.locator('[data-form-error]')).toBeVisible();
    await page.fill('#f-nome', 'Teste');
    await page.selectOption('#f-servico', { label: 'Envelopamento' });
    const [popup] = await Promise.all([context.waitForEvent('page'), page.getByRole('button', { name: /Enviar pelo WhatsApp/ }).click()]);
    expect(decodeURIComponent(popup.url()).replaceAll('+', ' ')).toContain('Tenho interesse em: Envelopamento');
    await popup.close();
    await at(page, '.ftr', 0);
    await page.getByRole('button', { name: 'Voltar ao topo' }).click();
    await page.waitForTimeout(2600);
    expect(await page.evaluate(() => scrollY)).toBeLessThan(5);
    await page.goto('/privacidade.html');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Política de privacidade');
  });
});
