// Dados institucionais confirmados nos sites publicados do Grupo PRO (auditoria Fase 01).
// Números de anos/projetos ficam de fora até confirmação oficial.

export const site = {
  name: 'Grupo PRO Comunicação Visual',
  whatsapp: '5547992911559',
  whatsappLabel: '(47) 99291-1559',
  email: 'adm@proprintcv.com.br',
  instagram: 'https://www.instagram.com/grupoprocomunicacao/',
  facebook: 'https://www.facebook.com/Grupoprocomunicacao/',
  address: 'Rua José Laércio Gonzaga, 120 · Galpão 01 e 02 · Centro · Brusque/SC',
  brands: [
    { name: 'ProPrint', area: 'Impressão digital', color: '#FF7B32' },
    { name: 'ProView', area: 'Fachadas e letreiros', color: '#FF5954' },
    { name: 'ProAds Time', area: 'Marketing de performance', color: '#55E49A' },
  ],
  nav: [
    { label: 'Serviços', href: '#servicos' },
    { label: 'Portfólio', href: '#portfolio' },
    { label: 'Eventos', href: '#eventos' },
    { label: 'Store', href: '#store' },
    { label: 'Sobre', href: '#sobre' },
  ],
};

/**
 * Contadores da abertura da pista (faixa preta, um por vez, nesta ordem).
 * Valores oficiais informados pelo cliente em 30/11/2026. Para atualizar, trocar só `value`.
 * `value: null` oculta o contador.
 */
export const stats: { value: number | null; prefix?: string; label: string }[] = [
  { value: 15, prefix: '+', label: 'Anos de experiência.' },
  { value: 23847, prefix: '+', label: 'Trabalhos realizados.' },
];

export const waLink = (msg = 'Olá! Vim pelo site e gostaria de um orçamento.') =>
  `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(msg)}`;
