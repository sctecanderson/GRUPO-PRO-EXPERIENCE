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

export const waLink = (msg = 'Olá! Vim pelo site e gostaria de um orçamento.') =>
  `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(msg)}`;
