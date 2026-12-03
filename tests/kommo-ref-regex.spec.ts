import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { buildRef } from '../src/content/site';
import type { Attribution, Channel, Touch } from '../src/lib/attribution';

// Confere as regex do Salesbot proposto (docs/kommo/atribuicao-site.salesbot.json) contra a referência
// que o site realmente gera. Sem navegador. O motor de regex da Kommo não é o do Node: o que passa aqui
// ainda precisa ser homologado na conta de teste. Os ids de campo do JSON são fictícios (900001+).

const raw = readFileSync(new URL('../docs/kommo/atribuicao-site.salesbot.json', import.meta.url), 'utf8');
const bot = JSON.parse(raw);

type SetField = { id: number; value: string };
const fields: SetField[] = [...bot['1'].question, ...bot['2'].question, ...bot['3'].question]
  .filter((h) => h.handler === 'action')
  .map((h) => ({ id: h.params.params.custom_fields_id, value: h.params.params.value }));

/** reproduz {{regexp./…/}}: troca pelo grupo 1; sem casamento, vazio */
const render = (value: string, msg: string) =>
  value.replace(/\{\{regexp\.\/(.*?)\/\}\}/g, (_, src: string) => new RegExp(src).exec(msg)?.[1] ?? '');
const field = (id: number, msg: string) => render(fields.find((f) => f.id === id)!.value, msg);

const SOURCE = 900001, MEDIUM = 900002, CAMPAIGN = 900003, CONTENT = 900004, LAST = 900005, FIRST = 900006;
const gate = new RegExp(bot['0'].question[0].params.conditions[0].condition_value.slice(1, -1));

const touch = (o: Partial<Touch>): Touch => ({
  channel: 'direct', source: '', medium: '', campaign: '', content: '', referrer: '', ts: '', ...o,
});

const cases: { name: string; a: Attribution; produto: string }[] = [
  { name: 'tudo preenchido', produto: 'backdrop-300', a: { first: touch({ channel: 'paid' }), last: touch({ channel: 'paid', source: 'google', medium: 'cpc', campaign: 'campanha-x', content: 'anuncio-1' }) } },
  { name: 'direto, tudo vazio', produto: '', a: { first: touch({}), last: touch({}) } },
  { name: 'conteúdo vazio', produto: 'balcao', a: { first: touch({ channel: 'direct' }), last: touch({ channel: 'social', source: 'instagram', medium: 'social', campaign: 'c2' }) } },
  { name: 'só fonte', produto: '', a: { first: touch({ channel: 'organic' }), last: touch({ channel: 'organic', source: 'google' }) } },
  { name: 'valores longos (limite de 140)', produto: 'p'.repeat(60), a: { first: touch({ channel: 'referral' }), last: touch({ channel: 'paid', source: 's'.repeat(60), medium: 'm'.repeat(60), campaign: 'c'.repeat(60), content: 'k'.repeat(60) }) } },
  { name: 'símbolos normalizados', produto: 'Backdrop, PRO | 300', a: { first: touch({ channel: 'other' }), last: touch({ channel: 'other', source: 'a.b_c-d', medium: 'e|mail', campaign: 'Promoção = Verão', content: 'x,y' }) } },
];

test.describe('regex do Salesbot x referência do site', () => {
  // eslint-disable-next-line no-empty-pattern
  test.beforeEach(({}, info) => { test.skip(info.project.name !== 'desktop', 'sem navegador: basta um projeto'); });

  for (const c of cases) {
    // o WhatsApp pode entregar uma ou duas quebras de linha antes da referência
    for (const sep of ['\n\n', '\n', ' ']) {
      test(`${c.name} (separador ${JSON.stringify(sep)})`, () => {
        const ref = buildRef(c.a, c.produto);
        const msg = `Olá! Vim pelo site e gostaria de um orçamento.${sep}${ref}`;
        const [, l, f, p] = /^Ref: gp1\|L=([^|]*)\|F=([^|]*)\|P=(.*)$/.exec(ref)!;
        const [, source, medium, campaign, content] = l.split(',');
        expect(gate.test(msg)).toBe(true);
        expect(field(SOURCE, msg)).toBe(source);
        expect(field(MEDIUM, msg)).toBe(medium);
        expect(field(CAMPAIGN, msg)).toBe(campaign);
        expect(field(CONTENT, msg)).toBe(content);
        expect(field(LAST, msg)).toBe(`${l}|F=${f}|P=${p}`);
        expect(field(FIRST, msg)).toBe(`site|1a=${f as Channel}|${l}`);
      });
    }
  }

  test('visita direta não passa pelo filtro que atualiza os utm_*; os demais canais passam', () => {
    const utmGate = new RegExp(bot['1'].question[1].params.conditions[0].condition_value.slice(1, -1));
    expect(bot['1'].question[1].params.result[0].params.step).toBe(3);
    for (const channel of ['paid', 'organic', 'social', 'referral', 'direct', 'other'] as Channel[]) {
      const ref = buildRef({ first: touch({ channel: 'paid' }), last: touch({ channel }) }, 'balcao');
      expect(utmGate.test(`Olá!\n${ref}`), channel).toBe(channel !== 'direct');
    }
    // os quatro utm_* só são gravados no passo 3; a última origem é gravada antes do filtro, para qualquer canal
    const ids = (step: string) => bot[step].question.filter((h: { handler: string }) => h.handler === 'action').map((h: { params: { params: { custom_fields_id: number } } }) => h.params.params.custom_fields_id);
    expect(ids('1')).toEqual([LAST]);
    expect(ids('3')).toEqual([SOURCE, MEDIUM, CAMPAIGN, CONTENT]);
    expect(ids('2')).toEqual([FIRST]);
  });

  test('mensagem sem referência ou com referência cortada não passa do filtro', () => {
    for (const msg of ['oi', 'Ref: gp2|L=paid', 'Ref: gp1', 'vi o anúncio na página da Black Week']) expect(gate.test(msg)).toBe(false);
  });

  test('o bot proposto não envia mensagem, não muda etapa nem responsável', () => {
    for (const forbidden of ['send_message', 'show', 'change_status', 'change_responsible', 'add_note', 'set_responsible']) {
      expect(raw).not.toContain(`"${forbidden}"`);
    }
  });
});
