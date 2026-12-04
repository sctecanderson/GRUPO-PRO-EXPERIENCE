/*
 * Assistente PRO — fluxo guiado (Fase 1: Backdrop PRO e Balcão PRO). Lógica pura: sem DOM, sem rede.
 * Todo preço e toda condição vêm de src/content/valores.ts; nada é calculado além do que a página /valores/ já mostra.
 */
import {
  INSTALLMENTS, backdrop, balcao, balcaoEconomia, conditions, brl, brlText, cardTotal,
  type BackdropModel, type Installment, type Offer,
} from '../content/valores';

export type StepId =
  | 'produto' | 'uso' | 'espaco' | 'modelo' | 'opcao' | 'modeloCombo' | 'quantidade' | 'balcao'
  | 'arte' | 'quando' | 'pagamento' | 'cidade' | 'nome';

export type Answers = Partial<Record<StepId, string>>;
export interface Option { v: string; label: string; detail?: string; badge?: string }

/** Respostas digitadas pelo visitante: nunca são gravadas no navegador */
export const FREE_TEXT: readonly StepId[] = ['cidade', 'nome'];
export const FREE_MAX = 60;

const condition = (title: string) => conditions.find((c) => c.title === title)!.text;
export const termsShown = conditions.filter((c) => c.title !== 'Reposição e adicionais');

export const model = (id?: string): BackdropModel | undefined => backdrop.find((m) => m.id === id);
const meters = (cm: number) => `${(cm / 100).toFixed(2).replace('.', ',')} m`;

// ---------- espaço disponível → modelo sugerido ----------
const sized = () => backdrop.filter((m) => m.sidesWidth !== null).sort((a, b) => a.sidesWidth! - b.sidesWidth!);

/** Faixas geradas das larguras com laterais: o valor de cada faixa é o seu limite inferior em cm ("0" = menor que todos) */
export function spaceOptions(): Option[] {
  const s = sized();
  return [
    { v: '0', label: `Menos de ${meters(s[0].sidesWidth!)}` },
    ...s.map((m, i) => {
      const next = s[i + 1];
      return { v: String(m.sidesWidth), label: next ? `De ${meters(m.sidesWidth!)} a ${meters(next.sidesWidth! - 1)}` : `${meters(m.sidesWidth!)} ou mais` };
    }),
    { v: 'ns', label: 'Não sei a largura' },
  ];
}

/** Maior modelo cuja largura total com laterais cabe no espaço informado */
export function suggestModel(space?: string): BackdropModel | undefined {
  const cm = Number(space);
  if (!space || Number.isNaN(cm)) return undefined;
  return sized().filter((m) => m.sidesWidth! <= cm).pop();
}

const CONFIRM_NOTE = 'Confirme as medidas e o local com a equipe comercial.';
const SUGGESTION_NOTE = `É uma sugestão pela largura informada, não uma garantia de instalação. ${CONFIRM_NOTE}`;

// ---------- pagamento ----------
export const paymentLabel = (o: Offer, pay: string, fmt: (v: number) => string = brl): string => {
  if (pay === 'avista') return `à vista ${fmt(o.avista)}`;
  const n = Number(pay) as Installment;
  const p = o.parcelas[n];
  const total = cardTotal(o, n);
  return p === null || total === null ? `cartão em ${n}x (condição confirmada pelo atendimento)` : `cartão em ${n}x de ${fmt(p)} (total ${fmt(total)})`;
};

function paymentOptions(o: Offer): Option[] {
  return [
    { v: 'avista', label: `À vista · ${brl(o.avista)}`, detail: '50% no pedido e 50% no despacho' },
    ...INSTALLMENTS.map((n) => {
      const p = o.parcelas[n];
      const total = cardTotal(o, n);
      return p === null || total === null
        ? { v: String(n), label: `${n}x no cartão`, detail: 'Condição confirmada pelo atendimento' }
        : { v: String(n), label: `${n}x de ${brl(p)}`, detail: `Total ${brl(total)}` };
    }),
    { v: 'ns', label: 'Ainda vou decidir' },
  ];
}

const balcaoOffer = (a: Answers): Offer => (a.opcao === 'combo' ? balcao.combo : balcao.avulso);
/** oferta do produto principal da conversa */
export const mainOffer = (a: Answers): Offer | undefined => (a.produto === 'balcao' ? balcaoOffer(a) : model(a.modelo)?.offer);

// ---------- passos ----------
export function flow(a: Answers): StepId[] {
  if (a.produto === 'backdrop') return ['produto', 'uso', 'espaco', 'modelo', 'quantidade', 'balcao', 'arte', 'quando', 'pagamento', 'cidade', 'nome'];
  if (a.produto === 'balcao') return ['produto', 'opcao', ...(a.opcao === 'combo' ? ['modeloCombo' as const] : []), 'quantidade', 'arte', 'quando', 'pagamento', 'cidade', 'nome'];
  return ['produto'];
}
/** próximo passo sem resposta; null = conversa completa */
export const nextStep = (a: Answers): StepId | null => flow(a).find((id) => a[id] === undefined) ?? null;
export const isOther = (a: Answers) => a.produto === 'outro';
/** passos já respondidos, na ordem do fluxo: trocar uma resposta antiga não a leva para o fim (restore depende disso) */
export const answered = (a: Answers): StepId[] => flow(a).filter((id) => a[id] !== undefined);
/** formas de pagamento sem valores: valem enquanto o modelo está sendo trocado e ainda não há oferta */
const PAYMENT_PLAIN: Record<string, string> = { avista: 'À vista', ...Object.fromEntries(INSTALLMENTS.map((n) => [n, `${n}x no cartão`])), ns: 'Ainda vou decidir' };

export function question(id: StepId, a: Answers): string {
  switch (id) {
    case 'produto': return 'O que você procura?';
    case 'uso': return 'Onde você vai usar o Backdrop?';
    case 'espaco': return 'Qual a largura disponível no local, contando as laterais?';
    case 'modelo': {
      const s = suggestModel(a.espaco);
      if (s) return `Pelo espaço informado, sugiro o ${s.name}. Escolha o modelo (você pode trocar):`;
      if (a.espaco === '0') return 'Pelas medidas publicadas, nenhum modelo com laterais cabe nesse espaço. Você pode escolher um modelo mesmo assim ou falar com a equipe:';
      return 'Sem problema. Escolha o modelo que quer conhecer:';
    }
    case 'opcao': return 'Como você quer o Balcão PRO?';
    case 'modeloCombo': return 'Com qual Backdrop PRO você pretende comprar?';
    case 'quantidade': return a.produto === 'balcao' ? 'Quantos balcões?' : 'Quantas unidades do Backdrop?';
    case 'balcao': return `Quer o Balcão PRO junto? No combo, à vista, ele sai ${brl(balcaoEconomia)} mais barato que avulso.`;
    case 'arte': return 'Você já tem a arte?';
    case 'quando': return 'Para quando você precisa?';
    case 'pagamento': return a.produto === 'balcao' ? 'Qual forma de pagamento te interessa? Valores por balcão:' : 'Qual forma de pagamento te interessa? Valores por Backdrop:';
    case 'cidade': return 'Em qual cidade e estado você está? (opcional)';
    case 'nome': return 'Como podemos te chamar? (opcional)';
  }
}

export function options(id: StepId, a: Answers): Option[] {
  switch (id) {
    case 'produto': return [
      { v: 'backdrop', label: 'Backdrop PRO', detail: 'Estrutura para eventos e fotos' },
      { v: 'balcao', label: 'Balcão PRO', detail: 'Balcão personalizado dobrável' },
      { v: 'outro', label: 'Outro produto ou serviço' },
    ];
    case 'uso': return [
      { v: 'evento', label: 'Evento ou feira' }, { v: 'foto', label: 'Fotos e vídeos' },
      { v: 'loja', label: 'Loja ou recepção' }, { v: 'outro', label: 'Outro uso' },
    ];
    case 'espaco': return spaceOptions();
    case 'modelo': {
      const s = suggestModel(a.espaco);
      return backdrop.map((m) => ({
        v: m.id,
        label: `${m.name} · ${brl(m.offer.avista)} à vista`,
        detail: `Frente ${m.width} × ${m.height} cm · com laterais ${m.sidesWidth ? `${m.sidesWidth} cm` : 'a confirmar'}`,
        badge: s?.id === m.id ? 'Sugerido' : undefined,
      }));
    }
    case 'opcao': return [
      { v: 'avulso', label: `Só o balcão · ${brl(balcao.avulso.avista)}`, detail: 'Venda avulsa, valor à vista' },
      { v: 'combo', label: `Com um Backdrop PRO · ${brl(balcao.combo.avista)}`, detail: 'Valor do balcão no combo, à vista' },
    ];
    case 'modeloCombo': return [
      ...backdrop.map((m) => ({ v: m.id, label: m.name, detail: `Frente ${m.width} cm · com laterais ${m.sidesWidth ?? '?'} cm · ${brl(m.offer.avista)} à vista` })),
      { v: 'ns', label: 'Ainda não sei' },
    ];
    case 'quantidade': return [{ v: '1', label: '1 unidade' }, { v: '2', label: '2 unidades' }, { v: '3+', label: '3 ou mais' }];
    case 'balcao': return [
      { v: 'sim', label: `Sim, no combo · ${brl(balcao.combo.avista)}`, detail: 'Valor do balcão, à vista' },
      { v: 'nao', label: 'Não, só o Backdrop' },
    ];
    case 'arte': return [{ v: 'tenho', label: 'Já tenho a arte' }, { v: 'criar', label: 'Preciso criar' }, { v: 'ns', label: 'Ainda não sei' }];
    case 'quando': return [{ v: 'mes', label: 'Neste mês' }, { v: 'proximo', label: 'No próximo mês' }, { v: 'depois', label: 'Mais para frente' }, { v: 'ns', label: 'Sem data definida' }];
    case 'pagamento': { const o = mainOffer(a); return o ? paymentOptions(o) : []; }
    default: return [];
  }
}

/** Observações publicadas ou de segurança mostradas logo após uma resposta */
export function note(id: StepId, a: Answers): string | null {
  if (id === 'modelo') {
    const m = model(a.modelo);
    const cm = Number(a.espaco);
    if (m?.sidesWidth && !Number.isNaN(cm) && m.sidesWidth > cm) return `Atenção: o ${m.name} com laterais mede ${m.sidesWidth} cm, mais que a faixa informada. Confirme o espaço com a equipe comercial.`;
    return suggestModel(a.espaco) ? SUGGESTION_NOTE : CONFIRM_NOTE;
  }
  if (id === 'quantidade' && a.quantidade !== '1') return condition('Duas unidades');
  if (id === 'arte' && a.arte === 'criar') return condition('Arte');
  if (id === 'quando') return condition('Produção');
  return null;
}

export function answerLabel(id: StepId, a: Answers): string {
  const v = a[id] ?? '';
  if (FREE_TEXT.includes(id)) return v || 'Prefiro não informar';
  if (id === 'pagamento' && !mainOffer(a)) return PAYMENT_PLAIN[v] ?? v;
  const o = options(id, a).find((x) => x.v === v);
  return o ? o.label : v;
}

/** respostas sem o que foi digitado pelo visitante */
export const withoutTyped = (a: Answers): Answers => Object.fromEntries(Object.entries(a).filter(([id]) => !FREE_TEXT.includes(id as StepId))) as Answers;

/** texto digitado: uma linha, curto, sem "|" (não pode imitar a linha de referência) */
export const cleanText = (v: string) => v.replace(/[\u0000-\u001f\u007f|]+/g, ' ').replace(/\bref\s*:/gi, '').replace(/\s+/g, ' ').trim().slice(0, FREE_MAX);

// ---------- resumo, mensagem e produto ----------
/** identificador de produto para o P= da referência (mesmos identificadores dos botões do site) */
export function productId(a: Answers): string {
  if (a.produto === 'backdrop') return a.modelo ? `backdrop-${a.modelo}` : 'backdrop';
  if (a.produto === 'balcao') return a.opcao ? `balcao-${a.opcao}` : 'balcao';
  return '';
}

export function productName(a: Answers): string {
  if (a.produto === 'backdrop') return a.modelo ? `Backdrop ${model(a.modelo)!.name}` : 'Backdrop PRO';
  if (a.produto === 'balcao') return a.opcao === 'combo' ? 'Balcão PRO (combo com Backdrop PRO)' : a.opcao === 'avulso' ? 'Balcão PRO (venda avulsa)' : 'Balcão PRO';
  return '';
}

export function summary(a: Answers): [string, string][] {
  const rows: [string, string][] = [['Produto', productName(a)]];
  const money = brlText;
  const m = model(a.modelo);
  if (a.produto === 'backdrop' && m) {
    rows.push(['Medidas', `frente ${m.width} × ${m.height} cm; com laterais ${m.sidesWidth ? `${m.sidesWidth} cm` : 'a confirmar'}`]);
    if (a.uso) rows.push(['Uso', answerLabel('uso', a)]);
    if (a.espaco) rows.push(['Largura disponível', answerLabel('espaco', a)]);
  }
  const combo = model(a.modeloCombo);
  if (a.produto === 'balcao' && a.opcao === 'combo') rows.push(['Backdrop do combo', combo ? `${combo.name} (frente ${combo.width} cm; com laterais ${combo.sidesWidth} cm)` : 'ainda não sei']);
  if (a.quantidade) rows.push(['Quantidade', a.quantidade === '3+' ? '3 ou mais' : a.quantidade]);
  if (a.produto === 'backdrop' && a.balcao) rows.push(['Balcão PRO', a.balcao === 'sim' ? 'sim, no combo' : 'não']);
  if (a.arte) rows.push(['Arte', answerLabel('arte', a)]);
  if (a.quando) rows.push(['Para quando', answerLabel('quando', a)]);
  const offer = mainOffer(a);
  if (offer && a.pagamento) {
    if (a.pagamento === 'ns') rows.push(['Pagamento', `ainda vou decidir (à vista ${money(offer.avista)} por unidade)`]);
    else rows.push(['Pagamento de interesse', `${paymentLabel(offer, a.pagamento, money)}, por unidade`]);
    if (a.produto === 'backdrop' && a.balcao === 'sim') rows.push(['Balcão no combo', `${paymentLabel(balcao.combo, a.pagamento === 'ns' ? 'avista' : a.pagamento, money)}, por unidade`]);
  }
  if (a.cidade) rows.push(['Cidade', a.cidade]);
  if (a.nome) rows.push(['Nome', a.nome]);
  return rows;
}

export const summaryMessage = (a: Answers) =>
  ['Olá! Resumo do Assistente PRO (site do Grupo PRO):', '', ...summary(a).map(([k, v]) => `${k}: ${v}`), '', 'Gostaria de confirmar as medidas e as condições com a equipe.'].join('\n');

/** mensagem do acesso direto quando já se sabe o produto (texto próprio: cada mensagem tem um único P=) */
export const directMessage = (a: Answers) => `Olá! Estou no Assistente PRO do site e quero falar com a equipe sobre: ${productName(a)}.`;

// ---------- estado gravado na aba (somente escolhas por botão) ----------
export interface Saved { v: 1; h: StepId[]; a: Answers }

export function serialize(history: StepId[], a: Answers): Saved {
  const h = history.filter((id) => !(FREE_TEXT.includes(id) && a[id]));
  return { v: 1, h, a: Object.fromEntries(h.map((id) => [id, a[id]])) as Answers };
}

/** Reconstrói a conversa aceitando só passos e valores conhecidos; o que não conferir é descartado dali em diante */
export function restore(raw: unknown): { history: StepId[]; answers: Answers } {
  const history: StepId[] = [];
  const answers: Answers = {};
  const s = raw as Partial<Saved> | null;
  if (s?.v !== 1 || !Array.isArray(s.h) || !s.a) return { history, answers };
  for (const id of s.h) {
    const v = s.a[id];
    if (typeof v !== 'string' || answers[id] !== undefined || !flow(answers).includes(id)) break;
    const known = id === 'pagamento' && !mainOffer(answers) ? Object.hasOwn(PAYMENT_PLAIN, v) : options(id, answers).some((o) => o.v === v);
    if (FREE_TEXT.includes(id) ? v !== '' : !known) break;
    answers[id] = v;
    history.push(id);
  }
  return { history, answers };
}
