import { test, expect } from '@playwright/test';

// Página comercial /valores/: preços e totais vindos de src/content/valores.ts, parcelamento, WhatsApp, rotas e temas
type CardPlan = [parcela: string, total: string];
const BACKDROP: { id: string; avista: string; p3: CardPlan; p6: CardPlan; p10: CardPlan }[] = [
  { id: '150', avista: 'R$ 2.399,00', p3: ['R$ 866,33', 'R$ 2.599,00'], p6: ['R$ 449,83', 'R$ 2.699,00'], p10: ['R$ 289,90', 'R$ 2.899,00'] },
  { id: '225', avista: 'R$ 2.999,00', p3: ['R$ 1.066,33', 'R$ 3.199,00'], p6: ['R$ 549,83', 'R$ 3.299,00'], p10: ['R$ 369,90', 'R$ 3.699,00'] },
  { id: '300', avista: 'R$ 3.499,00', p3: ['R$ 1.233,00', 'R$ 3.699,00'], p6: ['R$ 633,17', 'R$ 3.799,00'], p10: ['R$ 399,90', 'R$ 3.999,00'] },
  { id: '375', avista: 'R$ 4.299,00', p3: ['R$ 1.499,67', 'R$ 4.499,00'], p6: ['R$ 783,17', 'R$ 4.699,00'], p10: ['R$ 489,90', 'R$ 4.899,00'] },
  { id: '450', avista: 'R$ 4.799,00', p3: ['R$ 1.666,33', 'R$ 4.999,00'], p6: ['R$ 866,50', 'R$ 5.199,00'], p10: ['R$ 539,90', 'R$ 5.399,00'] },
];
const wa = (href: string | null) => decodeURIComponent(href ?? '');

test('valores: rota direta, sem barra e header da home', async ({ page }) => {
  await page.goto('/valores');
  await expect(page).toHaveURL(/\/valores\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sua marca merece estar em destaque.');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/valores\/$/);
  expect(await page.locator('script[type="application/ld+json"]').count()).toBe(1);

  await page.goto('/');
  const cta = page.locator('.hdr__cta');
  await expect(cta).toHaveText('VER VALORES');
  await expect(cta).toHaveAttribute('href', '/valores/');
});

test('header: brilho do CTA pulsa, para no hover/foco e com animações desativadas', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'CTA do header oculto no celular');
  await page.goto('/');
  const cta = page.locator('.hdr__cta');
  const anim = () => cta.evaluate((el) => getComputedStyle(el, '::after').animationName);
  await expect.poll(anim).toBe('cta-pulse');
  await cta.hover();
  expect(await anim()).toBe('none');
  await page.mouse.move(0, 400);
  await cta.focus();
  expect(await anim()).toBe('none');
  await cta.blur();
  await page.evaluate(() => document.documentElement.classList.add('rm'));
  expect(await anim()).toBe('none');
});

test('destaque: VER VALORES é o único botão do hero e a cor se repete nos destaques', async ({ page }) => {
  const cor = (seletor: string, propriedade: string) => page.locator(seletor).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), propriedade);
  await page.goto('/');
  const botoes = page.locator('.hero__ctas a');
  await expect(botoes).toHaveCount(1);
  await expect(botoes).toContainText('VER VALORES');
  await expect(botoes).toHaveAttribute('href', '/valores/');
  const destaque = await cor('.hero__cta', 'background-color');
  expect(destaque).toBe('rgb(255, 138, 31)');

  await page.goto('/valores/#backdrop');
  expect(await cor('.vl-badge', 'background-color')).toBe(destaque);
  expect(await cor('.vl-model.is-featured article', 'box-shadow')).toContain(destaque);
  expect(await cor('.vl-offer--combo', 'box-shadow')).toContain(destaque);
  expect(await cor('.vl-save', 'background-color')).toBe(destaque);
});

test('fechamento: marca em contorno ao fundo e botão legível nos dois temas', async ({ page }) => {
  await page.goto('/valores/');
  const fim = page.locator('.vl-end');
  expect(await fim.evaluate((el) => getComputedStyle(el, '::before').backgroundImage)).toContain('marca-contorno-1000.webp');
  expect(await page.evaluate(() => fetch('/img/marca-contorno-1000.webp').then((r) => r.status))).toBe(200);
  for (const tema of ['dark', 'light']) {
    await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, tema);
    const botao = fim.locator('.btn--accent');
    // a cor transita ao trocar o tema: o toHaveCSS espera o valor final
    await expect(botao, `texto do botão no tema ${tema}`).toHaveCSS('color', 'rgb(244, 246, 245)');
    await expect(botao).toHaveCSS('background-color', 'rgb(11, 14, 13)');
  }
});

test('valores: preços, parcelamento, totais e pedido pelo WhatsApp', async ({ page }) => {
  await page.goto('/valores/#backdrop');
  const models = page.locator('.vl-model');
  await expect(models).toHaveCount(5);
  for (const [i, item] of BACKDROP.entries()) {
    const m = models.nth(i);
    await expect(m.locator('h3')).toHaveText(`PRO ${item.id}`);
    await expect(m.locator('.vl-price__value')).toHaveText(item.avista);
    await expect(m.locator('.vl-pay__out')).toContainText('10x no cartão');
    await expect(m.locator('.vl-pay__out')).toContainText(`${item.p10[0]} por parcela`);
    await expect(m.locator('.vl-pay__out')).toContainText(`Total: ${item.p10[1]}`);
  }
  await expect(models.nth(2).locator('.vl-badge')).toHaveText('Mais procurado');
  // medidas com laterais de todos os modelos, sem "A confirmar", e as duas laterais desenhadas
  for (const [i, laterais] of ['220', '296', '370', '445', '520'].entries()) {
    await expect(models.nth(i).locator('.vl-model__dims')).toContainText(`Com laterais${laterais} × 225 cm`);
    await expect(models.nth(i).locator('.d-side')).toHaveCount(2);
  }
  await expect(page.locator('.vl-model__dims .is-pending')).toHaveCount(0);

  // 3x, 6x e 10x em todos os 5 modelos: parcela e total oficiais na tela e na mensagem do WhatsApp
  for (const [i, item] of BACKDROP.entries()) {
    const m = models.nth(i);
    for (const [n, plan] of [[3, item.p3], [6, item.p6], [10, item.p10]] as const) {
      await m.locator(`input[value="${n}"]`).check();
      await expect(m.locator('.vl-pay__out')).toContainText(`${n}x no cartão`);
      await expect(m.locator('.vl-pay__out')).toContainText(`${plan[0]} por parcela`);
      await expect(m.locator('.vl-pay__out')).toContainText(`Total: ${plan[1]}`);
      await expect(m.locator('.vl-pay__out')).not.toContainText('Condição confirmada pelo atendimento');
      const href = wa(await m.locator('.vl-buy__cta').getAttribute('href'));
      expect(href, `PRO ${item.id} ${n}x`).toContain(`Pagamento: cartão em ${n}x de ${plan[0]}\nValor total: ${plan[1]}`);
    }
  }

  // PRO 300: à vista → mensagem igual à referência comercial
  const m300 = models.nth(2);
  await m300.locator('input[value="avista"]').check();
  await expect(m300.locator('.vl-pay__out')).toContainText('À vista em 2 vezes (1+1)');
  await expect(m300.locator('.vl-pay__out')).toContainText('50% no pedido (R$ 1.749,50) e 50% no despacho (R$ 1.749,50), mediante envio de foto após a produção');
  await expect(m300.locator('.vl-pay__out')).not.toContainText('Pagamento único');
  // a metade no pedido e a metade no despacho somam o valor à vista em todos os modelos
  for (const [i, item] of BACKDROP.entries()) {
    await models.nth(i).locator('input[value="avista"]').check();
    // o espaço entre R$ e o número é não separável (brl): \s cobre os dois
    const numero = (v: string) => Number(v.replace(/R\$\s*/, '').replace(/\./g, '').replace(',', '.'));
    const valores = (await models.nth(i).locator('.vl-pay__out span').textContent())!.match(/R\$\s*[\d.]+,\d{2}/g)!.map(numero);
    expect(valores, `PRO ${item.id}`).toHaveLength(2);
    expect(valores[0] + valores[1], `PRO ${item.id}`).toBeCloseTo(numero(item.avista), 2);
  }
  const msg = wa(await m300.locator('.vl-buy__cta').getAttribute('href'));
  expect(msg).toMatch(/^https:\/\/wa\.me\/5547992911559\?text=/);
  expect(msg).toContain('Olá! Vi o Backdrop PRO 300 no site do Grupo PRO e gostaria de fechar meu pedido.\n\nModelo: PRO 300\nMedidas: 300 × 225 cm\nPagamento: à vista\nValor: R$ 3.499,00\n\nGostaria de confirmar as condições de entrega.');

  // 10x de volta e teclado: setas trocam a forma de pagamento
  await m300.locator('input[value="10"]').check();
  expect(wa(await m300.locator('.vl-buy__cta').getAttribute('href'))).toContain('Pagamento: cartão em 10x de R$ 399,90\nValor total: R$ 3.999,00');
  await m300.locator('input[value="10"]').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(m300.locator('input[value="6"]')).toBeChecked();
  await expect(m300.locator('.vl-pay__out')).toContainText('R$ 633,17 por parcela');
  await expect(m300.locator('.vl-pay__out')).toContainText('Total: R$ 3.799,00');
});

test('valores: Balcão, Blackout, reposição e condições', async ({ page }) => {
  await page.goto('/valores/#balcao');
  const offers = page.locator('.vl-offer');
  const balcaoCases = [
    {
      idx: 0, avista: 'R$ 1.899,00', metade: 'R$ 949,50', opcao: 'Opção: venda avulsa',
      plans: [[10, 'R$ 229,90', 'R$ 2.299,00']] as const,
    },
    {
      idx: 1, avista: 'R$ 1.699,00', metade: 'R$ 849,50', opcao: 'Opção: combo com Backdrop PRO',
      plans: [[10, 'R$ 209,90', 'R$ 2.099,00']] as const,
    },
  ];
  for (const bc of balcaoCases) {
    const card = offers.nth(bc.idx);
    await expect(card.locator('.vl-price__value')).toHaveText(bc.avista);
    await expect(card.locator('.vl-pay__out')).toContainText('10x no cartão');
    await expect(card.locator('.vl-pay__out')).toContainText(`${bc.plans[0][1]} por parcela`);
    await expect(card.locator('.vl-pay__out')).toContainText(`Total: ${bc.plans[0][2]}`);

    await card.locator('input[value="avista"]').check();
    await expect(card.locator('.vl-pay__out')).toContainText('À vista em 2 vezes (1+1)');
    await expect(card.locator('.vl-pay__out')).toContainText(`50% no pedido (${bc.metade}) e 50% no despacho (${bc.metade})`);
    const waAvista = wa(await card.locator('.vl-buy__cta').getAttribute('href'));
    expect(waAvista).toContain(bc.opcao);
    expect(waAvista).toContain(`Pagamento: à vista\nValor: ${bc.avista}`);

    for (const n of [3, 6]) { // sem referência comercial: nada é calculado
      await card.locator(`input[value="${n}"]`).check();
      await expect(card.locator('.vl-pay__out')).toContainText('Condição confirmada pelo atendimento');
      expect(wa(await card.locator('.vl-buy__cta').getAttribute('href'))).toContain(`Pagamento: cartão em ${n}x (condição a confirmar)`);
    }

    for (const [n, parcela, total] of bc.plans) {
      await card.locator(`input[value="${n}"]`).check();
      await expect(card.locator('.vl-pay__out')).toContainText(`${n}x no cartão`);
      await expect(card.locator('.vl-pay__out')).toContainText(`${parcela} por parcela`);
      await expect(card.locator('.vl-pay__out')).toContainText(`Total: ${total}`);
      await expect(card.locator('.vl-pay__out')).not.toContainText('Condição confirmada pelo atendimento');
      const waCard = wa(await card.locator('.vl-buy__cta').getAttribute('href'));
      expect(waCard).toContain(bc.opcao);
      expect(waCard).toContain(`Pagamento: cartão em ${n}x de ${parcela}\nValor total: ${total}`);
    }
  }
  await expect(offers.nth(1)).toContainText('Economize R$ 200,00 à vista');
  await expect(offers.nth(1).locator('.vl-badge')).toHaveText('COMBO EXCLUSIVO');
  await expect(offers.nth(0).locator('.vl-badge')).toHaveCount(0);
  const kit = page.locator('#backdrop .vl-foot');
  await expect(kit).toHaveCount(3);
  await expect(kit.nth(0)).toContainText('tecido Oxford com impressão digital de alta definição sem emendas');
  await expect(kit.nth(0)).toContainText('velcros costurados e acabamento em corte laser');
  await expect(kit.nth(1)).toContainText('O acabamento lateral com tecido está incluso');
  await expect(kit.nth(1)).toContainText('medidas finais da produção são confirmadas no atendimento após o fechamento do pedido');
  await expect(kit.nth(2)).toHaveText('* Não incluso arte/desenvolvimento.');
  await expect(page.locator('#backdrop')).not.toContainText('PRO 375 e do PRO 450');
  expect(wa(await offers.nth(1).locator('.vl-buy__cta').getAttribute('href'))).toContain('Opção: combo com Backdrop PRO');

  const bo = page.locator('[data-tiles="blackout"] .vl-tile__price');
  await expect(bo).toHaveText(['R$ 180,00à vista', 'R$ 195,00à vista', 'R$ 220,00à vista', 'R$ 250,00à vista', 'R$ 285,00à vista']);
  await expect(page.locator('[data-tiles="blackout"] .vl-tile__inst').first()).toContainText('ou 10x de R$ 22,50');
  const rp = page.locator('[data-tiles="reposicao"] .vl-tile__price');
  await expect(rp).toHaveText(['R$ 699,00à vista', 'R$ 799,00à vista', 'R$ 899,00à vista', 'R$ 1.099,00à vista', 'R$ 1.199,00à vista']);
  await expect(page.locator('[data-tiles="reposicao"] .vl-tile__inst').last()).toContainText('ou 10x de R$ 137,90');
  await expect(page.locator('#reposicao')).toContainText('Frete da reposição não incluso');
  await expect(page.locator('#condicoes')).toContainText('5% de desconto na compra de duas unidades');

  // demonstração do Blackout
  await page.locator('input[name="light"][value="off"]').check();
  await expect(page.locator('[data-light]')).not.toHaveClass(/is-on/);

  // nenhum link vazio; todas as âncoras existem
  const hrefs = await page.locator('main a').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
  for (const h of hrefs) {
    expect(h, 'link sem destino').not.toBe('');
    if (h.startsWith('#')) expect(await page.locator(h).count(), h).toBe(1);
  }
});

test('valores: tema claro, alto contraste e sem erros', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('gp-prefs', JSON.stringify({ theme: 'light', contrast: true, motion: 'off' })));
  await page.goto('/valores/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('html')).toHaveClass(/rm/);
  await expect(page.locator('.hdr .logo--preta')).toBeVisible();
  const bg = await page.locator('main.vl').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe('rgb(240, 242, 240)');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test('institucional: ProAds Time e Marketing de performance continuam na oferta', async ({ page }) => {
  await page.goto('/');
  for (const sel of ['[data-brands] li', '[data-fronts] li', '[data-brands-inline] li']) await expect(page.locator(sel), sel).toHaveCount(3);
  await expect(page.locator('[data-brands]')).toContainText('ProAds Time');
  await expect(page.locator('[data-fronts]')).toContainText('ProAds Time');
  await expect(page.locator('[data-ftr-brands]')).toContainText('ProAds Time');
  await expect(page.locator('[data-ftr-services] li')).toHaveCount(8);
  await expect(page.locator('[data-ftr-services]')).toContainText('Marketing de performance');
  await expect(page.locator('[data-station]', { hasText: 'Marketing de performance' })).toContainText('Anúncios online para comércio local e lojas virtuais');
  await expect(page.locator('.ftr__brand p')).toContainText('marketing de performance');
  await page.goto('/valores/');
  await expect(page.locator('[data-brands]')).toContainText('ProAds Time');
});

// Tabela comercial oficial dos Backdrops (03/12/2026); o PRO 450 usa a coluna "PRO 400" da imagem
const OFICIAL: [id: string, largura: number, avista: string, planos: [number, string, string][]][] = [
  ['150', 150, '2.399,00', [[3, '866,33', '2.599,00'], [6, '449,83', '2.699,00'], [10, '289,90', '2.899,00']]],
  ['225', 225, '2.999,00', [[3, '1.066,33', '3.199,00'], [6, '549,83', '3.299,00'], [10, '369,90', '3.699,00']]],
  ['300', 300, '3.499,00', [[3, '1.233,00', '3.699,00'], [6, '633,17', '3.799,00'], [10, '399,90', '3.999,00']]],
  ['375', 375, '4.299,00', [[3, '1.499,67', '4.499,00'], [6, '783,17', '4.699,00'], [10, '489,90', '4.899,00']]],
  ['450', 450, '4.799,00', [[3, '1.666,33', '4.999,00'], [6, '866,50', '5.199,00'], [10, '539,90', '5.399,00']]],
];

test('tabela oficial: tela e mensagem completa do WhatsApp em cada modalidade', async ({ page }) => {
  await page.goto('/valores/#backdrop');
  await expect(page.locator('.vl-model')).toHaveCount(5);
  for (const [id, largura, avista, planos] of OFICIAL) {
    const m = page.locator('.vl-model', { has: page.locator(`#m-${id}`) });
    const texto = async () => (await m.locator('.vl-pay__out').innerText()).replace(/\s+/g, ' ');
    const mensagem = async () => new URL((await m.locator('.vl-buy__cta').getAttribute('href'))!).searchParams.get('text');
    const completa = (...pagamento: string[]) => [`Olá! Vi o Backdrop PRO ${id} no site do Grupo PRO e gostaria de fechar meu pedido.`, '', `Modelo: PRO ${id}`, `Medidas: ${largura} × 225 cm`, ...pagamento, '', 'Gostaria de confirmar as condições de entrega.'].join('\n');
    await expect(m.locator('h3')).toHaveText(`PRO ${id}`);
    for (const [n, parcela, total] of [...planos, ...planos.slice(0, 1)]) {
      await m.locator(`input[value="${n}"]`).check();
      expect(await texto()).toContain(`${n}x no cartão R$ ${parcela} por parcela Total: R$ ${total}`);
      expect(await mensagem()).toBe(completa(`Pagamento: cartão em ${n}x de R$ ${parcela}`, `Valor total: R$ ${total}`));
    }
    await m.locator('input[value="avista"]').check();
    await expect(m.locator('.vl-price__value')).toHaveText(`R$ ${avista}`);
    expect(await texto()).toContain('À vista em 2 vezes (1+1)');
    expect(await mensagem()).toBe(completa('Pagamento: à vista', `Valor: R$ ${avista}`));
  }
});

test('valores: tablet (768x1024) sem overflow horizontal e 5 cards visíveis', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'viewport fixo de tablet');
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/valores/#backdrop');
  await expect(page.locator('.vl-model')).toHaveCount(5);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
