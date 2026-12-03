import { test, expect, type Page } from '@playwright/test';

// A origem do visitante e a referência no WhatsApp só existem com o aceite da categoria "marketing".

const UTM = '/?utm_source=google&utm_medium=cpc&utm_campaign=campanha-x&utm_content=anuncio-1';
const stored = (page: Page) => page.evaluate(() => sessionStorage.getItem('gp-attr-v1'));
const texts = (page: Page) => page.locator('a[href^="https://wa.me/"]').evaluateAll((as) =>
  as.map((a) => new URL((a as HTMLAnchorElement).href).searchParams.get('text') ?? ''));
const withRef = async (page: Page) => (await texts(page)).filter((t) => t.includes('Ref: gp1|')).length;

async function expectNothing(page: Page) {
  expect(await stored(page)).toBeNull();
  expect((await texts(page)).length).toBeGreaterThan(0);
  expect(await withRef(page)).toBe(0);
}
async function expectCaptured(page: Page) {
  expect(await stored(page)).toContain('campanha-x');
  const all = await texts(page);
  expect(await withRef(page)).toBe(all.length);
  for (const t of all) expect(t.match(/Ref: gp1/g)).toHaveLength(1);
}

test.describe('sem escolha feita', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const path of ['/', '/valores/']) {
    test(`${path}: nada é gravado; ao aceitar na mesma página, grava e atualiza os links; ao retirar, apaga`, async ({ page }) => {
      await page.goto(path + UTM.slice(1));
      await expectNothing(page);
      await page.locator('.consent [data-act="all"]').click();
      await expectCaptured(page);
      const produtos = (await texts(page)).filter((t) => /\|P=[a-z]/.test(t)).length;
      expect(produtos).toBeGreaterThan(0); // o produto de cada link é preservado ao refazer
      await page.locator('[data-consent-open]').first().evaluate((el) => (el as HTMLElement).click());
      await page.locator('.consent [data-c="marketing"]').uncheck();
      await page.locator('.consent [data-act="custom"]').click();
      await expectNothing(page);
    });
  }

  test('o aviso informa o registro de origem em Marketing e cabe na tela; a política não se contradiz', async ({ page }) => {
    await page.goto('/');
    await page.locator('.consent [data-act="custom"]').click();
    await expect(page.locator('.consent__opt', { hasText: 'Marketing' })).toContainText('registro da origem do contato');
    const box = (await page.locator('.consent').boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1);
    await page.goto('/privacidade.html');
    await expect(page.locator('main')).toContainText('somente depois que você aceita a categoria marketing');
    await expect(page.locator('main')).not.toContainText('não armazenam dados neste site');
    await expect(page.locator('main')).toContainText('A categoria marketing também abrange o registro da origem do contato');
  });

  test('recusar ("somente necessários") não grava nem acrescenta referência', async ({ page }) => {
    await page.goto(UTM);
    await page.locator('.consent [data-act="none"]').click();
    await expectNothing(page);
  });

  test('404 sem aceite: nada é gravado nem acrescentado', async ({ page }) => {
    await page.goto('/404.html' + UTM.slice(1));
    await expectNothing(page);
  });
});

test.describe('medição aceita, marketing recusado', () => {
  test.use({ storageState: { cookies: [], origins: [{ origin: 'http://127.0.0.1:5173', localStorage: [{ name: 'gp-consent-v1', value: '{"analytics":true,"marketing":false,"ts":"2026-12-03T00:00:00.000Z"}' }] }] } });

  test('não grava, não pede nada de novo, e apaga registro que tenha sobrado', async ({ page }) => {
    await page.goto(UTM);
    await expect(page.locator('.consent')).toBeHidden();
    await expectNothing(page);
    await page.evaluate(() => sessionStorage.setItem('gp-attr-v1', '{"first":{"channel":"paid"},"last":{"channel":"paid","campaign":"campanha-x"}}'));
    await page.reload();
    await expectNothing(page);
  });
});

test.describe('marketing já aceito', () => {
  test.use({ storageState: 'tests/consent-marketing.json' });

  for (const path of ['/', '/valores/', '/404.html']) {
    test(`${path}: grava e acrescenta a referência`, async ({ page }) => {
      await page.goto(path + UTM.slice(1));
      await expectCaptured(page);
    });
  }
});

// Registros gravados antes de o aviso citar a origem do contato: sem o campo "origin".
const legacy = (analytics: boolean, marketing: boolean) => ({ cookies: [], origins: [{ origin: 'http://127.0.0.1:5173', localStorage: [{ name: 'gp-consent-v1', value: JSON.stringify({ analytics, marketing, ts: '2026-11-29T00:00:00.000Z' }) }] }] });
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('gp-consent-v1')!));
const ask = (page: Page) => page.locator('.consent [data-view="origin"]');

test.describe('marketing aceito com o texto antigo', () => {
  test.use({ storageState: legacy(true, true) });

  for (const path of ['/', '/valores/']) {
    test(`${path}: pede aceite só da origem, sem gravar antes e sem travar o WhatsApp`, async ({ page }) => {
      await page.goto(path + UTM.slice(1));
      await expect(ask(page)).toBeVisible();
      await expect(page.locator('.consent [data-view="main"]')).toBeHidden();
      await expectNothing(page);
      const box = (await page.locator('.consent').boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1);
      await page.mouse.wheel(0, 900);
      await page.locator('.fab__btn--wa').click({ trial: true }); // visível e não coberto pelo aviso
      await expect.poll(async () => { // nenhum botão flutuante fica atrás do aviso no celular
        if (page.viewportSize()!.width > 767) return true;
        const top = (await page.locator('.consent').boundingBox())!.y;
        const fab = (await page.locator('.fab').boundingBox())!;
        return fab.y + fab.height <= top;
      }).toBe(true);
      await page.reload(); // ignorar o pedido: volta a aparecer, nada é gravado
      await expect(ask(page)).toBeVisible();
      await expectNothing(page);
    });
  }

  test('autorizar: grava, acrescenta a referência e preserva as outras escolhas', async ({ page }) => {
    await page.goto(UTM);
    await page.locator('.consent [data-act="origin-yes"]').click();
    await expect(page.locator('.consent')).toBeHidden();
    await expectCaptured(page);
    expect(await saved(page)).toMatchObject({ analytics: true, marketing: true, ts: '2026-11-29T00:00:00.000Z', origin: { v: 1, granted: true } });
    await page.reload();
    await expect(page.locator('.consent')).toBeHidden();
  });

  test('não autorizar: é respeitado e as outras escolhas ficam', async ({ page }) => {
    await page.goto(UTM);
    await page.locator('.consent [data-act="origin-no"]').click();
    await expectNothing(page);
    expect(await saved(page)).toMatchObject({ analytics: true, marketing: true, origin: { granted: false } });
    await page.reload();
    await expect(page.locator('.consent')).toBeHidden();
    // salvar as preferências sem mexer não transforma a recusa em aceite
    await page.locator('[data-consent-open]').first().evaluate((el) => (el as HTMLElement).click());
    await page.locator('.consent [data-act="custom"]').click();
    await expectNothing(page);
    expect((await saved(page)).origin.granted).toBe(false);
  });

  test('salvar preferências com marketing já marcado não vale como aceite da origem', async ({ page }) => {
    await page.goto(UTM);
    await page.locator('[data-consent-open]').first().evaluate((el) => (el as HTMLElement).click());
    await page.locator('.consent [data-act="custom"]').click();
    await expect(ask(page)).toBeVisible();
    await expectNothing(page);
    expect((await saved(page)).origin).toBeUndefined();
  });

  test('404: sem o novo aceite nada é gravado', async ({ page }) => {
    await page.goto('/404.html' + UTM.slice(1));
    await expectNothing(page);
  });
});

test.describe('recusa antiga', () => {
  test.use({ storageState: legacy(false, false) });

  test('continua respeitada: sem aviso, sem registro', async ({ page }) => {
    await page.goto(UTM);
    await expect(page.locator('.consent')).toBeHidden();
    await expectNothing(page);
    expect(await saved(page)).toEqual({ analytics: false, marketing: false, ts: '2026-11-29T00:00:00.000Z' });
  });
});

