import { test, expect } from '@playwright/test';

// Botões flutuantes (WhatsApp + topo) e convite do Assistente PRO — src/components/floating.ts
const wa = (href: string | null) => decodeURIComponent(href ?? '');

const EXPECTED_WA_OPTIONS = [
  ['Backdrop', 'Olá! Vim pelo site do Grupo PRO e quero um orçamento de um Backdrop.'],
  ['Balcão', 'Olá! Vim pelo site do Grupo PRO e quero um orçamento de um Balcão.'],
  ['Banner', 'Olá! Vim pelo site do Grupo PRO e quero um orçamento de um Banner.'],
  ['Adesivos', 'Olá! Vim pelo site do Grupo PRO e quero um orçamento de Adesivos.'],
  ['Placa ou Fachada', 'Olá! Vim pelo site do Grupo PRO e quero um orçamento de uma Placa ou Fachada.'],
  ['Outro assunto', 'Olá! Vim pelo site do Grupo PRO e gostaria de falar sobre outro assunto.'],
] as const;

test('assistente: convite após 12 s, uma vez por sessão, fecha e reabre pelo ícone', async ({ page }) => {
  await page.clock.install();
  await page.goto('/valores/');
  const assist = page.locator('#assistente-pro');
  const toggle = page.locator('[data-assist-toggle]');
  await expect(assist).toBeHidden();

  await page.clock.fastForward(12500);
  await expect(assist).toBeVisible();
  await expect(assist).toContainText('Assistente PRO');
  await expect(assist).toContainText('Está em dúvida sobre qual tamanho de Backdrop escolher?');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  // ao clicar em Conversar pelo WhatsApp, mostra a escolha de produto antes de abrir o WhatsApp
  const waBtn = assist.getByRole('button', { name: 'Conversar pelo WhatsApp' });
  await expect(waBtn).toBeVisible();
  await expect(assist.locator('[data-wa-picker]')).toBeHidden();
  await waBtn.click();
  await expect(assist.locator('[data-wa-picker]')).toBeVisible();

  const opts = assist.locator('[data-wa-picker] a[data-wa-static]');
  await expect(opts).toHaveCount(EXPECTED_WA_OPTIONS.length);
  for (let i = 0; i < EXPECTED_WA_OPTIONS.length; i++) {
    const [label, msg] = EXPECTED_WA_OPTIONS[i];
    const opt = opts.nth(i);
    await expect(opt).toHaveText(label);
    await expect(opt).toHaveAttribute('data-wa-static', '');
    await expect(opt).toHaveAttribute('target', '_blank');
    const href = wa(await opt.getAttribute('href'));
    expect(href).toMatch(/^https:\/\/wa\.me\/5547992911559\?text=/);
    expect(href).toContain(msg);
  }

  // botão voltar retorna ao convite principal
  await assist.locator('[data-wa-back]').click();
  await expect(assist.locator('[data-wa-picker]')).toBeHidden();
  await expect(waBtn).toBeVisible();

  await page.getByRole('button', { name: 'Fechar convite do Assistente PRO' }).click();
  await expect(assist).toBeHidden();
  expect(await page.evaluate(() => sessionStorage.getItem('gp-assist'))).toBe('closed');

  // mesma sessão: não reaparece sozinho
  await page.reload();
  await page.clock.fastForward(20000);
  await expect(assist).toBeHidden();

  // reabre manualmente pelo ícone (no celular o ícone entra após rolar)
  await page.evaluate(() => scrollTo(0, 900));
  await toggle.click();
  await expect(assist).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(assist).toBeHidden();
});

test('assistente: mensagem institucional na home e espera o painel de acessibilidade fechar', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.locator('[data-a11y-toggle]').click();
  await page.clock.fastForward(13000);
  await expect(page.locator('#assistente-pro')).toBeHidden();
  await page.keyboard.press('Escape');
  await page.clock.fastForward(3000);
  const assist = page.locator('#assistente-pro');
  await expect(assist).toBeVisible();
  await expect(assist).toContainText('Precisa de ajuda para escolher o produto ideal para sua marca?');
  await assist.getByRole('button', { name: 'Conversar pelo WhatsApp' }).click();
  await expect(assist.locator('[data-wa-picker]')).toBeVisible();
  expect(wa(await assist.locator('[data-wa-opt="backdrop"]').getAttribute('href'))).toContain('Olá! Vim pelo site do Grupo PRO e quero um orçamento de um Backdrop.');
});

test('voltar ao topo: aparece após 400px e retorna ao início (animações ativadas e desativadas)', async ({ page }) => {
  for (const motion of ['on', 'off']) {
    await page.addInitScript((m) => localStorage.setItem('gp-prefs', JSON.stringify({ motion: m })), motion);
    await page.goto('/valores/');
    const top = page.getByRole('button', { name: 'Voltar ao topo' });
    await expect(top).toBeHidden();
    await page.evaluate(() => scrollTo(0, 2200));
    await expect(top).toBeVisible();
    await top.click();
    await expect.poll(() => page.evaluate(() => scrollY), { timeout: 4000 }).toBeLessThan(5);
  }
});

test('assistente: não abre sozinho em #contato nem com campo em foco; dispara ao sair de #contato', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  const assist = page.locator('#assistente-pro');

  await page.evaluate(() => document.querySelector('#contato')!.scrollIntoView({ behavior: 'instant', block: 'start' }));
  await page.clock.runFor(100);
  await page.clock.fastForward(13000);
  await expect(assist).toBeHidden();

  await page.locator('#f-nome').focus();
  await page.clock.fastForward(3000);
  await expect(assist).toBeHidden();

  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    scrollTo(0, 900);
  });
  await page.clock.runFor(100);
  await page.clock.fastForward(3000);
  await expect(assist).toBeVisible();
});

test('assistente: convite automático recolhe ao entrar em #contato sem bloquear o formulário e permite reabertura manual', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  const assist = page.locator('#assistente-pro');
  const toggle = page.locator('[data-assist-toggle]');

  await page.clock.fastForward(12500);
  await expect(assist).toBeVisible();

  await page.evaluate(() => document.querySelector('#contato')!.scrollIntoView({ behavior: 'instant', block: 'start' }));
  await page.clock.runFor(100);
  await expect(assist).toBeHidden();
  expect(await page.evaluate(() => sessionStorage.getItem('gp-assist'))).not.toBe('closed');

  // formulário e botão de envio ficam livres para clique/toque
  await page.locator('#f-nome').click({ trial: true });
  await page.locator('.form button[type="submit"]').click({ trial: true });

  // abertura manual em #contato continua funcionando
  await page.clock.runFor(100);
  await toggle.click();
  await expect(assist).toBeVisible();

  // focar um campo do formulário recolhe o convite sem gravar fechamento permanente
  await page.locator('#f-nome').focus();
  await expect(assist).toBeHidden();
  expect(await page.evaluate(() => sessionStorage.getItem('gp-assist'))).not.toBe('closed');
});

test('assistente: com convite aberto e rolagem até o footer, permanece dentro da viewport sem cortar sob o header', async ({ page }) => {
  await page.goto('/');
  const assist = page.locator('#assistente-pro');
  const toggle = page.locator('[data-assist-toggle]');

  await page.evaluate(() => scrollTo(0, 900));
  await toggle.click();
  await expect(assist).toBeVisible();

  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(assist).toBeVisible();
  await expect.poll(async () => {
    const b = await assist.boundingBox();
    if (!b) return false;
    const hdrH = await page.locator('.hdr').evaluate((el) => (el as HTMLElement).offsetHeight);
    return b.y >= hdrH && b.y >= 0 && b.y + b.height <= page.viewportSize()!.height + 1;
  }).toBe(true);
  await expect(page.locator('[data-assist-close]')).toBeInViewport();
});
