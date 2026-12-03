/* Mascote do Assistente PRO: um só desenho (mascote/) no convite flutuante e no cabeçalho da conversa. */
import './mascote/mascote-avatar-estados.css';
import head from './mascote/mascote-avatar-cabeca.svg?raw';

/** cópia do SVG com identificadores próprios: com ids repetidos, os degradês somem quando a primeira cópia está oculta */
export const mascotHead = (scope: string) => head.replace(/(id="|url\(#)gp-/g, `$1gp-${scope}-`);
