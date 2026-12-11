import { test, expect, type Page } from '@playwright/test';

// Chat do Kommo no Assistente PRO — src/components/kommo.ts.
// O código do Kommo é SIMULADO aqui: estes testes cobrem o lado do site, não o Kommo nem o Salesbot.
const useSnippet = (page: Page, snippet: string) =>
  page.route(/kommo-snippet\.html\?/, (route) =>
    route.fulfill({ contentType: 'application/javascript', body: `export default ${JSON.stringify(snippet)}` }));

const FAKE = `<script>
  window.__calls = [];
  window.crmPlugin = function (method, fn) {
    window.__calls.push(method);
    if (method === 'onChatReady') setTimeout(function () {
      document.querySelector(window.crmPluginConfig.onlinechat.container).textContent = 'chat simulado';
      fn();
    }, 50);
  };
</script>`;

const openAssistant = async (page: Page) => {
  await page.goto('/valores/');
  await page.evaluate(() => scrollTo(0, 900)); // no celular o ícone entra após rolar
  await page.locator('[data-assist-toggle]').click();
};

test('kommo sem código: assistente atual, somente WhatsApp', async ({ page }) => {
  await useSnippet(page, '<!-- vazio -->');
  await openAssistant(page);
  await expect(page.locator('[data-assist-chat]')).toHaveCount(0);
  await expect(page.locator('#assistente-pro .fab__cta')).toHaveCount(1);
});

test('kommo com código: carrega só no clique, em modo frame, com um único botão flutuante', async ({ page }) => {
  await useSnippet(page, FAKE);
  await openAssistant(page);
  const assist = page.locator('#assistente-pro');
  await expect(assist.getByRole('button', { name: 'Conversar pelo WhatsApp' })).toBeVisible();
  expect(await page.evaluate(() => [typeof (window as any).crmPlugin, typeof (window as any).crmPluginConfig])).toEqual(['undefined', 'undefined']);

  await assist.getByRole('button', { name: 'Conversar aqui no site' }).click();
  await expect(page.locator('#gp-kommo-chat')).toHaveText('chat simulado');
  await expect(assist.locator('.fab__status')).toBeHidden();
  const cfg = await page.evaluate(() => (window as any).crmPluginConfig);
  expect(cfg.hidden).toBe(true);
  expect(cfg.onlinechat).toMatchObject({ mode: 'frame', container: '#gp-kommo-chat', locale: { extends: 'pt' }, theme: { header: false } });
  expect(await page.evaluate(() => (window as any).__calls)).toContain('runChatShow');
  await expect(assist.getByRole('button', { name: 'Conversar pelo WhatsApp' })).toBeInViewport();
  await expect(assist.locator('.fab__assist-head')).toBeInViewport();
  await expect(page.locator('.fab__btn--wa')).toHaveCount(1);

  // fechar e reabrir mantém a conversa
  await page.getByRole('button', { name: 'Fechar convite do Assistente PRO' }).click();
  await page.locator('[data-assist-toggle]').click();
  await expect(page.locator('#gp-kommo-chat')).toHaveText('chat simulado');
});

test('kommo bloqueado: avisa e mantém o WhatsApp', async ({ page }) => {
  await page.route('https://kommo.invalid/**', (r) => r.abort());
  await useSnippet(page, '<script src="https://kommo.invalid/button.js"></script>');
  await openAssistant(page);
  await page.locator('[data-assist-chat]').click();
  await expect(page.locator('.fab__status')).toContainText('Não foi possível abrir o chat agora');
  await expect(page.locator('#assistente-pro [data-assist-wa]')).toBeVisible();
});
