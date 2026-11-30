/*
 * Pose de passagem entre a cena do veículo e a pista (protótipo original: área branca em cima,
 * área preta embaixo, carro lateral apoiado na divisão). A cena do veículo termina exatamente
 * nesta pose e a pista começa nela: a troca de seção não aparece.
 */

/** Foto lateral normalizada (canvas 3:1, scripts/normalize-vehicle.mjs): base de contato dos pneus e raio do pneu */
export const CONTACT = 0.965;
export const TIRE_R = 0.0639;

export interface SidePose {
  w: number; // largura do carro lateral (px)
  x: number; // borda esquerda do carro (px)
  div: number; // Y da divisão branco/preto = linha de contato dos pneus (px)
}

export function handoffPose(vw: number, vh: number, mobile: boolean): SidePose {
  return mobile
    ? { w: vw * 0.74, x: vw * 0.05, div: vh * 0.5 }
    : { w: Math.min(vw * 0.4, 720), x: vw * 0.07, div: vh * 0.6 };
}
