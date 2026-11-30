import { gsap, reducedMotion } from '../lib/motion';
import { CONTACT, TIRE_R, handoffPose } from '../lib/journey';
import { prepareRegistro } from '../lib/registro';
import { reportTravel } from '../lib/speedo';

/*
 * Cena do veículo — etapas em uma timeline (progresso 0→1 do scroll):
 *  A 0.00–0.09  abertura: a faixa clara sobe do rodapé com o carro apoiado nela; o carro entra
 *               pela esquerda com as rodas girando; "Nossos serviços" + título + texto
 *  B 0.10–0.17  saída do texto: título sai, carro vai ao centro
 *  C 0.17–0.25  close: câmera aproxima; mão entra pela esquerda
 *    0.25–0.48  aplicação: câmera acompanha a mão, máscara segue a lâmina
 *  D 0.48–0.57  mão desliza para baixo e sai; câmera recua (carro completamente envelopado)
 *  G 0.575–0.755 passagem para a pista (protótipo original): área branca sobe atrás do carro,
 *               área preta sobe por baixo; o carro diminui até a pose de passagem (lib/journey),
 *               apoiado na divisão. A pista começa exatamente nesta pose.
 *  (posições em unidades da timeline; a altura da seção é ajustada para a mesma velocidade de antes)
 *
 * Câmera: o carro (inner) recebe translate(L, T) scale(s) com origem 0 0.
 * A lâmina fica num X de tela quase fixo; o carro desliza por baixo dela,
 * então o recorte do braço (borda esquerda da foto) nunca entra na tela.
 */

/** Medidas da foto da mão (assets/src/proto/b64-05): lâmina em ~95,5% da largura, centro vertical em ~50% */
const BLADE_X = 0.955;
const BLADE_Y = 0.5;
/** Centro vertical da lateral (portas) dentro da foto do carro */
const BODY_Y = 0.6;


interface Rig {
  cw: number; // largura do carro sem zoom (px)
  zoom: number; // escala do close
  x0: number; // X da lâmina no início da passada (fração da largura da tela)
  x1: number; // X da lâmina no fim da passada
  sw: number; // largura da foto da mão (fração da tela) — garante recorte fora do quadro
  presY: number; // base do carro na apresentação (fração da altura)
  centerY: number; // base do carro centralizado
}

const RIGS: Record<'desktop' | 'mobile', Rig> = {
  desktop: { cw: 0.84, zoom: 1.45, x0: 0.2, x1: 0.42, sw: 0.46, presY: 0.9, centerY: 0.76 },
  mobile: { cw: 0.96, zoom: 2.0, x0: 0.24, x1: 0.46, sw: 0.5, presY: 0.84, centerY: 0.68 },
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (v: number) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };
/** fim da timeline (unidades); a altura da seção corresponde a este comprimento */
const G_END = 0.755;

export function initWrap() {
  const sec = document.querySelector<HTMLElement>('[data-wrap]')!;
  const stage = sec.querySelector<HTMLElement>('.wrap__stage')!;
  const light = sec.querySelector<HTMLElement>('[data-light]')!;
  const floor = sec.querySelector<HTMLElement>('[data-floor]')!;
  const copy = sec.querySelector<HTMLElement>('[data-wrap-copy]')!;
  const title = sec.querySelector<HTMLElement>('[data-reg]')!;
  const car = sec.querySelector<HTMLElement>('[data-car]')!;
  const inner = sec.querySelector<HTMLElement>('[data-car-inner]')!;
  const wrapped = sec.querySelector<HTMLElement>('[data-car-wrapped]')!;
  const blank = sec.querySelector<HTMLElement>('[data-car-blank]')!;
  const reflect = sec.querySelector<HTMLElement>('[data-reflect]')!;
  const sq = sec.querySelector<HTMLElement>('[data-squeegee]')!;
  const caption = sec.querySelector<HTMLElement>('[data-wrap-caption]')!;
  const paper = sec.querySelector<HTMLElement>('[data-paper]')!;
  const ink = sec.querySelector<HTMLElement>('[data-ink]')!;

  if (reducedMotion()) return;

  const { lines, ghosts } = prepareRegistro(title);

  const mm = gsap.matchMedia();
  mm.add({ desktop: '(min-width: 768px)', mobile: '(max-width: 767px)' }, (ctx) => {
    const mobile = !!ctx.conditions?.mobile;
    const rig = RIGS[mobile ? 'mobile' : 'desktop'];
    // estados das etapas (cada um 0→1, tweenados pela timeline)
    const st = { rise: 0, enter: 0, center: 0, zin: 0, p: 0, zout: 0, hand: 0, split: 0, shrink: 0 };

    const draw = () => {
      const vw = stage.clientWidth;
      const vh = stage.clientHeight;
      const cw = Math.min(rig.cw * vw, 1500);
      car.style.setProperty('--cw', `${cw}px`);
      const ch = cw / 3;

      // enquadramentos (L = x do carro, T = y do topo do carro, s = escala)
      const L1 = (vw - cw) / 2;
      const Tpres = rig.presY * vh - ch;
      const Tcen = rig.centerY * vh - ch;
      const appX = (p: number) => lerp(rig.x0, rig.x1, p) * vw; // X da lâmina na tela
      const appL = (p: number) => appX(p) - p * cw * rig.zoom;
      const appT = vh * 0.58 - BODY_Y * ch * rig.zoom;

      // A — entra pela esquerda (desacelerando) enquanto a faixa sobe com ele; começa fora do quadro,
      // então nunca "brota" do rodapé: o que sobe primeiro é a faixa
      const startX = -cw * 1.02;
      let L = lerp(startX, L1, st.enter);
      let T = lerp(Tpres, Tcen, st.center) + (1 - st.rise) * (vh - Tpres + 4);
      let s = 1;
      // entra no close (p = 0)
      L = lerp(L, appL(0), st.zin);
      T = lerp(T, appT, st.zin);
      s = lerp(s, rig.zoom, st.zin);
      // durante a aplicação a câmera segue a mão
      if (st.zin >= 1) L = appL(st.p);
      // recua para o enquadramento central
      if (st.zout > 0) {
        L = lerp(appL(1), L1, st.zout);
        T = lerp(appT, Tcen, st.zout);
        s = lerp(rig.zoom, 1, st.zout);
      }
      // G — diminui até a pose de passagem, apoiado na divisão branco/preto
      const hp = handoffPose(vw, vh, mobile);
      const sHand = hp.w / cw;
      L = lerp(L, hp.x, st.shrink);
      T = lerp(T, hp.div - (hp.w / 3) * CONTACT, st.shrink);
      s = lerp(s, sHand, st.shrink);

      gsap.set(inner, { x: L, y: T, scale: s });
      // a faixa clara é a base do carro: o topo dela é a linha de contato dos pneus
      const contact = T + ch * s * CONTACT;
      floor.style.setProperty('--floor-y', `${contact}px`);
      // área branca sobe da divisão até o topo (atrás do carro); área preta sobe do rodapé até a divisão
      paper.style.setProperty('--paper-top', `${lerp(contact, 0, st.split)}px`);
      ink.style.setProperty('--ink-top', `${lerp(vh + 2, contact, st.split)}px`);
      reflect.style.opacity = String(0.13 * (1 - st.split));

      // percurso real do carro (entrada lateral): gira as rodas e alimenta o velocímetro
      const travel = st.enter * (L1 - startX);
      inner.style.setProperty('--wheel', `${((travel / (TIRE_R * cw)) * 180) / Math.PI}deg`);
      reportTravel('wrap', travel / cw);

      // máscara da arte acompanha a lâmina; a foto sem adesivos recebe o recorte complementar
      // (as duas fotos têm o santo-antônio em posições ligeiramente diferentes: nunca aparecem sobrepostas)
      const clip = `inset(0 ${(1 - st.p) * 100}% 0 0)`;
      wrapped.style.clipPath = clip;
      reflect.style.clipPath = clip;
      blank.style.clipPath = `inset(0 0 0 ${st.p * 100}%)`;

      // mão: lâmina em appX; entra pela esquerda; ao terminar desliza para baixo
      const sw = rig.sw * vw;
      const sh = sw / 3;
      const enter = 1 - st.zin; // 1 = fora (à esquerda)
      const bladeX = appX(st.p) - enter * vw * 0.5;
      const stroke = Math.sin(st.p * Math.PI * 6) * (1 - st.hand);
      const bladeY = T + BODY_Y * ch * s + stroke * sh * 0.06;
      gsap.set(sq, {
        x: bladeX - BLADE_X * sw,
        y: bladeY - BLADE_Y * sh + st.hand * vh * 0.75,
        rotation: stroke * -2 + st.hand * 9,
        visibility: st.zin > 0.01 && st.hand < 1 ? 'visible' : 'hidden',
      });
      sq.style.setProperty('--sw', `${sw}px`);
    };

    gsap.set(copy.querySelectorAll('.eyebrow, .wrap__lede'), { opacity: 0, y: 16 });
    gsap.set(lines, { opacity: 0, yPercent: 30 });
    draw();

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 0.7, invalidateOnRefresh: true, onRefresh: draw,
        // G segue a rolagem sem atraso: no ponto da troca de seção a pose de passagem está sempre completa
        onUpdate: (self) => {
          const p = self.progress * G_END;
          st.split = smooth((p - 0.575) / 0.08);
          st.shrink = smooth((p - 0.63) / 0.125);
          draw();
        },
      },
    });

    // A — abertura: faixa clara sobe com o carro; ele entra rodando pela esquerda
    tl.to(st, { rise: 1, duration: 0.06, ease: 'power2.out', onUpdate: draw }, 0)
      .to(st, { enter: 1, duration: 0.09, ease: 'power2.out', onUpdate: draw }, 0)
      .fromTo(light, { opacity: 0.55 }, { opacity: 1, duration: 0.06 }, 0) // glow já presente sob o hero que se dissolve
      .fromTo(car, { filter: 'brightness(0.55)' }, { filter: 'brightness(1)', duration: 0.06, ease: 'power1.out' }, 0)
      .to(copy.querySelector('.eyebrow'), { opacity: 1, y: 0, duration: 0.03 }, 0.015);
    lines.forEach((line, i) => {
      const [c, m] = ghosts[i];
      const at = 0.02 + i * 0.016;
      tl.to(line, { opacity: 1, yPercent: 0, duration: 0.04, ease: 'power2.out' }, at)
        .fromTo(c, { x: '-0.045em', opacity: 0.5 }, { x: 0, opacity: 0, duration: 0.05 }, at)
        .fromTo(m, { x: '0.045em', opacity: 0.5 }, { x: 0, opacity: 0, duration: 0.05 }, at);
    });
    tl.to(copy.querySelector('.wrap__lede'), { opacity: 1, y: 0, duration: 0.035 }, 0.05)
      // B — texto sai antes de qualquer ferramenta
      .to(copy, { y: () => -innerHeight * 0.12, opacity: 0, duration: 0.05, ease: 'power2.in' }, 0.1)
      .to(st, { center: 1, duration: 0.07, ease: 'power2.inOut', onUpdate: draw }, 0.11)
      // C — close e entrada da mão
      .to(st, { zin: 1, duration: 0.07, ease: 'power2.inOut', onUpdate: draw }, 0.17)
      .to(st, { p: 1, duration: 0.235, ease: 'none', onUpdate: draw }, 0.245)
      // D — mão desce e sai; câmera recua; carro volta à base
      .to(st, { hand: 1, duration: 0.05, ease: 'power2.in', onUpdate: draw }, 0.485)
      .to(st, { zout: 1, duration: 0.07, ease: 'power2.inOut', onUpdate: draw }, 0.5)
      .fromTo(caption, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.03 }, 0.56)
      // G — passagem para a pista: branco em cima, preto embaixo, carro menor na divisão
      .to(caption, { opacity: 0, duration: 0.025 }, 0.575)
      .to(light, { opacity: 0, duration: 0.06 }, 0.575)
      .to({}, { duration: G_END - 0.575 }, 0.575); // G é calculado direto da rolagem (onUpdate)

    const onResize = () => draw();
    addEventListener('resize', onResize);
    return () => removeEventListener('resize', onResize);
  });
}
