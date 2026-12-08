import { test, expect, type Page } from '@playwright/test';

interface AudioSpyOpts {
  initialState?: AudioContextState;
  resumeDelayMs?: number;
}

/** Instrumenta AudioContext antes do carregamento da página para registrar sons, estado suspended e desconexões. */
async function installAudioSpy(page: Page, opts: AudioSpyOpts = {}) {
  await page.addInitScript(({ initialState, resumeDelayMs }: AudioSpyOpts) => {
    const events: { type: 'ctx' | 'resume' | 'osc' | 'disconnect'; oscType?: string; freq?: number }[] = [];
    (window as unknown as { __audioEvents: typeof events }).__audioEvents = events;

    class MockAudioParam {
      private onSet?: (v: number) => void;
      constructor(onSet?: (v: number) => void) { this.onSet = onSet; }
      setValueAtTime(v: number) { this.onSet?.(v); }
      linearRampToValueAtTime() {}
      exponentialRampToValueAtTime() {}
    }

    class MockNode {
      connect() { return this; }
      disconnect() { events.push({ type: 'disconnect' }); }
    }

    class MockOsc extends MockNode {
      type = 'sine';
      frequency = new MockAudioParam((v) => { this._freq = v; });
      onended: (() => void) | null = null;
      private _freq = 0;
      start() { events.push({ type: 'osc', oscType: this.type, freq: this._freq }); }
      stop() { queueMicrotask(() => this.onended?.()); }
    }

    class MockBiquad extends MockNode {
      type = 'lowpass';
      frequency = new MockAudioParam();
      Q = new MockAudioParam();
    }

    class MockGain extends MockNode {
      gain = new MockAudioParam();
    }

    class MockAudioContext {
      state: AudioContextState = initialState ?? 'running';
      currentTime = 0;
      destination = new MockNode();
      constructor() { events.push({ type: 'ctx' }); }
      resume() {
        events.push({ type: 'resume' });
        return new Promise<void>((resolve) => {
          window.setTimeout(() => {
            this.state = 'running';
            resolve();
          }, resumeDelayMs ?? 0);
        });
      }
      createOscillator() { return new MockOsc(); }
      createBiquadFilter() { return new MockBiquad(); }
      createGain() { return new MockGain(); }
    }

    (window as unknown as Record<string, unknown>).AudioContext = MockAudioContext;
    (window as unknown as Record<string, unknown>).webkitAudioContext = MockAudioContext;
  }, opts);
}

const getAudioEvents = (page: Page) =>
  page.evaluate(() => (window as unknown as { __audioEvents: { type: string; oscType?: string; freq?: number }[] }).__audioEvents);

test.describe('Feedback sonoro sutil', () => {
  test('ativado por padrão sem violar autoplay: ícone ocupa lugar do antigo WhatsApp, sem duplicar no painel e mantendo WhatsApp flutuante', async ({ page }) => {
    await installAudioSpy(page);
    await page.goto('/');

    const headerSoundBtn = page.locator('[data-sound-toggle]');
    await expect(headerSoundBtn).toBeVisible();
    await expect(headerSoundBtn).toHaveAttribute('aria-pressed', 'true');
    // atalho do WhatsApp removido do topo, mas botão flutuante preservado
    await expect(page.locator('.hdr__actions [data-wa]')).toHaveCount(0);
    await expect(page.locator('.fab')).toBeVisible();

    // posição exata: Tema → Acessibilidade → Som
    const order = await page.evaluate(() => {
      const children = Array.from(document.querySelectorAll('.hdr__actions > *'));
      return {
        themeIdx: children.findIndex((el) => el.hasAttribute('data-theme-toggle')),
        a11yIdx: children.findIndex((el) => el.hasAttribute('data-a11y-toggle')),
        soundIdx: children.findIndex((el) => el.hasAttribute('data-sound-toggle')),
      };
    });
    expect(order.a11yIdx).toBe(order.themeIdx + 1);
    expect(order.soundIdx).toBe(order.a11yIdx + 1);

    // sem interação válida do visitante, hover sozinho não cria AudioContext nem toca som
    if ((await page.viewportSize())!.width >= 1024) {
      await page.locator('.hdr__nav a').first().hover();
      await page.waitForTimeout(90);
      expect(await getAudioEvents(page)).toHaveLength(0);
    }

    // sem controle de som duplicado dentro do painel de acessibilidade
    await page.click('[data-a11y-toggle]');
    await expect(page.locator('#a11y-panel [data-pref="sound"]')).toHaveCount(0);
    await page.click('[data-a11y-close]');
  });

  test('desativar por teclado persiste entre / e /valores/, mantém silêncio e reativação confirma com som', async ({ page }) => {
    await installAudioSpy(page);
    await page.goto('/');

    // desativa pelo botão de alto-falante via teclado
    const headerSoundBtn = page.locator('[data-sound-toggle]');
    await headerSoundBtn.focus();
    await page.keyboard.press('Enter');

    await expect(headerSoundBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('[data-a11y-status]')).toHaveText('Sons de interface desativados');

    // com som desativado, interações ficam silenciosas
    await page.evaluate(() => { (window as unknown as { __audioEvents: unknown[] }).__audioEvents.length = 0; });
    await page.click('[data-theme-toggle]');
    await page.click('[data-theme-toggle]');
    expect((await getAudioEvents(page)).filter((e) => e.type === 'osc')).toHaveLength(0);

    // escolha explícita (false) persiste ao navegar de / para /valores/
    await page.goto('/valores/');
    await expect(page.locator('.hdr__actions [data-wa]')).toHaveCount(0);
    await expect(page.locator('[data-sound-toggle]')).toHaveAttribute('aria-pressed', 'false');

    // reativar pelo ícone dispara confirmação suave de clique (2 osciladores + desconexão P3.2)
    await page.click('[data-sound-toggle]');
    await expect(page.locator('[data-sound-toggle]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-a11y-status]')).toHaveText('Sons de interface ativados');
    const afterEnable = await getAudioEvents(page);
    const oscs = afterEnable.filter((e) => e.type === 'osc');
    expect(oscs.some((o) => o.oscType === 'sine' && o.freq === 520)).toBe(true);
    expect(oscs.some((o) => o.oscType === 'triangle' && o.freq === 1040)).toBe(true);
    expect(afterEnable.some((e) => e.type === 'disconnect')).toBe(true);

    // desativa novamente e confirma que Restaurar padrões volta ao padrão (sound: true)
    await page.click('[data-sound-toggle]');
    await expect(page.locator('[data-sound-toggle]')).toHaveAttribute('aria-pressed', 'false');
    await page.click('[data-a11y-toggle]');
    await page.click('[data-a11y-restore]');
    await expect(page.locator('[data-sound-toggle]')).toHaveAttribute('aria-pressed', 'true');
    const restored = await page.evaluate(() => JSON.parse(localStorage.getItem('gp-prefs') || '{}'));
    expect(restored.sound).toBe(true);
    expect(restored.theme).toBe('dark');
  });

  test('AudioContext inicialmente suspenso: hover não força resume e 1º clique aguarda resume() antes de tocar', async ({ page }) => {
    await installAudioSpy(page, { initialState: 'suspended', resumeDelayMs: 25 });
    await page.addInitScript(() => {
      localStorage.setItem('gp-prefs', JSON.stringify({ theme: 'dark', sound: true }));
    });
    await page.goto('/');

    // hover com contexto suspenso não deve chamar resume nem tocar oscilador
    if ((await page.viewportSize())!.width >= 1024) {
      await page.locator('.hdr__nav a').first().hover();
      await page.waitForTimeout(80);
      const afterHover = await getAudioEvents(page);
      expect(afterHover.filter((e) => e.type === 'osc')).toHaveLength(0);
    }

    // 1º clique chama resume() e agenda o som de click somente após resolver
    await page.click('[data-theme-toggle]');
    await page.waitForTimeout(60);
    const events = await getAudioEvents(page);
    const resumeIdx = events.findIndex((e) => e.type === 'resume');
    const oscIdx = events.findIndex((e) => e.type === 'osc');
    expect(resumeIdx).toBeGreaterThanOrEqual(0);
    expect(oscIdx).toBeGreaterThan(resumeIdx);
  });

  test('desktop: sons distintos em hover e click, silêncio em texto, cookies e botão desabilitado', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'Hover fino aplicável somente a desktop');
    await installAudioSpy(page);
    await page.goto('/');

    // 1º gesto válido desbloqueia o contexto para habilitar hover no desktop
    await page.click('[data-a11y-toggle]');
    await page.click('[data-a11y-close]');
    await page.waitForTimeout(100);
    await page.evaluate(() => { (window as unknown as { __audioEvents: unknown[] }).__audioEvents.length = 0; });

    // texto comum não dispara hover
    await page.locator('.hero__lede').hover();
    await page.waitForTimeout(90);
    expect((await getAudioEvents(page)).filter((e) => e.type === 'osc')).toHaveLength(0);

    // banner de cookies (.consent) não dispara som em hover nem em clique
    const consentBtn = page.locator('.consent button').first();
    if (await consentBtn.isVisible().catch(() => false)) {
      await consentBtn.hover();
      await page.waitForTimeout(90);
      expect((await getAudioEvents(page)).filter((e) => e.type === 'osc')).toHaveLength(0);
      await consentBtn.click();
      await page.waitForTimeout(60);
      expect((await getAudioEvents(page)).filter((e) => e.type === 'osc')).toHaveLength(0);
    }

    // botão desabilitado não dispara som
    await page.click('[data-a11y-toggle]');
    await page.click('[data-size="-1"]');
    await page.waitForTimeout(80);
    await page.evaluate(() => { (window as unknown as { __audioEvents: unknown[] }).__audioEvents.length = 0; });
    const minusBtn = page.locator('[data-size="-1"]');
    await expect(minusBtn).toBeDisabled();
    await minusBtn.hover({ force: true });
    await page.waitForTimeout(90);
    expect((await getAudioEvents(page)).filter((e) => e.type === 'osc')).toHaveLength(0);
    await page.click('[data-a11y-close]');
    await page.waitForTimeout(80);
    await page.evaluate(() => { (window as unknown as { __audioEvents: unknown[] }).__audioEvents.length = 0; });

    // hover em item do menu dispara som de hover (sine 960 Hz)
    await page.locator('.hdr__nav a').first().hover();
    await page.waitForTimeout(90);
    const afterHover = (await getAudioEvents(page)).filter((e) => e.type === 'osc');
    expect(afterHover).toHaveLength(1);
    expect(afterHover[0]).toEqual({ type: 'osc', oscType: 'sine', freq: 960 });

    // click em botão de tema dispara som de click (distinto: 520 Hz + 1040 Hz)
    await page.click('[data-theme-toggle]');
    const afterClick = (await getAudioEvents(page)).filter((e) => e.type === 'osc');
    expect(afterClick.some((o) => o.oscType === 'sine' && o.freq === 520)).toBe(true);
    expect(afterClick.some((o) => o.oscType === 'triangle' && o.freq === 1040)).toBe(true);
  });

  test('/valores/: cooldown impede som duplicado ao clicar em .vl-seg label', async ({ page }) => {
    await installAudioSpy(page);
    await page.addInitScript(() => {
      localStorage.setItem('gp-prefs', JSON.stringify({ theme: 'dark', sound: true }));
    });
    await page.goto('/valores/');

    const segLabel = page.locator('.vl-seg label').nth(1);
    await segLabel.scrollIntoViewIfNeeded();
    await page.waitForTimeout(80);
    await page.evaluate(() => { (window as unknown as { __audioEvents: unknown[] }).__audioEvents.length = 0; });

    await segLabel.click();
    await page.waitForTimeout(60);

    // 1 clique = exatamente 2 osciladores de click (520 Hz + 1040 Hz), nunca 4 (duplicado)
    const clickOscs = (await getAudioEvents(page)).filter((e) => e.type === 'osc' && (e.freq === 520 || e.freq === 1040));
    expect(clickOscs).toHaveLength(2);
  });

  test('mobile/touch: pointerdown de rolagem não cria AudioContext e touch hover não toca som', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'Comportamento de ponteiro touch testado no projeto mobile');
    await installAudioSpy(page);
    await page.addInitScript(() => {
      localStorage.setItem('gp-prefs', JSON.stringify({ theme: 'dark', sound: true }));
    });
    await page.goto('/');

    // simula gesto de rolagem/toque fora de botão e hover simulado por toque
    await page.evaluate(() => {
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
      const target = document.querySelector('.hero__cta') || document.querySelector('.hdr__menu');
      target?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'touch' }));
    });

    const events = await getAudioEvents(page);
    expect(events).toHaveLength(0);
  });

  test('painel de acessibilidade: rolagem acontece internamente sem rolar a página ao fundo', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto('/');
    await page.click('[data-a11y-toggle]');

    const panel = page.locator('#a11y-panel');
    await expect(panel).toBeVisible();
    await expect(panel).toHaveAttribute('data-lenis-prevent', '');

    const before = await page.evaluate(() => ({
      winY: window.scrollY,
      panelTop: document.getElementById('a11y-panel')!.scrollTop,
      scrollable: document.getElementById('a11y-panel')!.scrollHeight > document.getElementById('a11y-panel')!.clientHeight,
    }));
    expect(before.scrollable).toBe(true);

    const box = (await panel.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 260);
    await page.waitForTimeout(250);

    const after = await page.evaluate(() => ({
      winY: window.scrollY,
      panelTop: document.getElementById('a11y-panel')!.scrollTop,
    }));
    expect(after.panelTop).toBeGreaterThan(before.panelTop);
    expect(after.winY).toBe(before.winY);
  });

  test('fallback silencioso: site funciona normalmente quando AudioContext falha ou não existe', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await page.addInitScript(() => {
      const Broken = function () { throw new Error('AudioContext blocked'); };
      (window as unknown as Record<string, unknown>).AudioContext = Broken;
      (window as unknown as Record<string, unknown>).webkitAudioContext = Broken;
    });

    await page.goto('/');
    await expect(page.locator('[data-sound-toggle]')).toHaveAttribute('aria-pressed', 'true');
    await page.click('[data-theme-toggle]');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(pageErrors).toHaveLength(0);
  });
});
