# DECISIONS — Grupo PRO Experience 2026

Fase 01 aprovada em 29/11/2026, com ajustes. Proposta: `docs/fase-01/proposta.html`.

## Aprovado
- Release 1 para 30/11/2026, condicionado à aprovação visual e técnica. **Sem deploy automático.**
- Código só em `SITE-NOVO/`. `REFERENCIA-ORIGINAL/` é intocável (index.html com base64: só inspeção direcionada).
- Conceito "Em Registro" **com moderação**: só a convergência C/M nos títulos. Sem réguas, marcas de corte, mono ou CMYK decorativo.
- Manchete: "Transformamos ideias em presença."
- Cor: verde da logo `#5CE5BB` (token `--pro`); amarelo `#FACC15` só em campanhas; gelo `#ECEEEC` na Store.
- Objetos principais em fotografia recortada real; SVG só para geometria e máscaras.
- Sem números de anos/projetos até confirmação.
- Store: vitrine com CTA de consulta, sem carrinho nem preços promocionais.

## Stack (instalada em SITE-NOVO)
- Vite 8, TypeScript 7, GSAP 3.15 + ScrollTrigger (licença "Standard no charge" da GSAP), Lenis 1.3 (só desktop com mouse), fontes Archivo (eixo wdth) e Inter via @fontsource (OFL, auto-hospedadas), sharp (pipeline de imagens), Playwright 1.65.
- Imagens: `npm run images` gera AVIF/WebP em `public/img` a partir de `assets/src` (proto = extraídas do protótipo; web = sites do Grupo PRO).
- Veículo "sem arte" gerado por script (máscara do verde + preenchimento), a partir do recorte do protótipo.
- Analytics (`src/lib/analytics.ts`): GA4, Google Ads, Meta Pixel e Clarity, **só no domínio grupopro.art.br em build de produção**. Sem GTM novo. Evento único `contact_whatsapp` / `Contact`.

## Pendências
- Banner de consentimento (LGPD) antes de publicar com os pixels.
- Confirmar números oficiais e descrições das três frentes.
- GLB do Backdrop/Balcão: nenhum arquivo na pasta do projeto.
- Fotos do portfólio estão em 900–1440px; originais em alta melhoram a parede do hero.

## Dados (fontes públicas do Grupo PRO)
- Proprint Serviços de Comunicação Visual Ltda. · CNPJ 65.977.151/0001-40 · Rua José Laércio Gonzaga, 120, Galpão 01 e 02, Centro, Brusque/SC
- adm@proprintcv.com.br · WhatsApp 5547992911559 · IG @grupoprocomunicacao
- IDs: GA4 `G-DJQ90WRLZR`, Ads `AW-18455862328`, Pixel `1572041594412395`, Clarity `y2e6juch7i`
- Sub-marcas: ProPrint `#FF7B32` impressão digital · ProView `#FF5954` fachadas e letreiros · ProAds Time `#55E49A` marketing de performance

## Revisão criativa 2 (29/11/2026)
- Narrativa: Hero → (zoom através da parede) → Veículo [apresentação · texto sai · close + espátula · mão desce e sai · partida] → (câmera sobe) → Pista vista de cima com 8 serviços + chegada à sede → Rolo esquerda→direita revela a galeria (gelo).
- Rolo saiu da transição do hero e passou para pista → galeria (momento 08 da narrativa). O hero agora transiciona por zoom-through.
- Câmera única na cena do veículo: a lâmina fica num X de tela quase fixo e o carro passa por baixo; assim o recorte do braço nunca entra no quadro (teste automático garante).
- Rolo: largura ≥ 2,05× a tela; o antebraço fica à direita do rolo e sempre ultrapassa a borda direita (teste automático garante).
- Pista: usa a vista superior REAL do mesmo veículo (protótipo b64-12). Sem deformar a foto lateral. Velocímetro descartado.
- Serviços da pista (`src/content/services.ts`): impressão digital, adesivos, envelopamento, fachadas ACM, letras caixa, luminosos e totens, estruturas para eventos, marketing de performance.

## Requisitos registrados para a próxima entrega (não implementar antes da aprovação)
- **Galeria** (obrigatória): editorial, horizontal, escalas e profundidade, parallax moderado, filtros (Fachadas, Letreiros, Envelopamento, Adesivos, Impressão digital, Eventos, Comunicação visual), ampliação (lightbox), teclado e toque. Só fotos reais.
- **Backdrop PRO e eventos**: abertura pantográfica fiel ao produto real (foto `bk-prova-estrutura.png` mostra a estrutura); GLB só se existir e não pesar (nenhum encontrado).
- **Store**: fundo gelo, foto fixa + segunda no hover, sombras suaves, CTA de consulta. Produtos: Backdrop PRO, Balcão PRO, Banner Roll-up, Tecido Oxford, Displays, Porta Menu Expositor Ajustável.
- **Tabela comercial**: referência estrutural do backdrop.grupopro.art.br (modelos 150/225/300/375/450 × 225 cm; linhas Backdrops, Combo com balcão, Blackout, Tecidos e reposição; faixas de quantidade 1–3/4–6/7+; Pix e cartão 3x/6x/10x). Dados em JSON separado da interface; **sem preços até confirmação** (modo "consultar"); sem checkout.
- **#SOMOSPRO**: institucional sem números até confirmação.
- **Footer completo**: logo, apresentação, ProPrint/ProView/ProAds Time, Store, links de serviços/produtos/portfólio, contatos, endereço, redes, CNPJ, política de privacidade, direitos; voltar ao topo com Banner Roll-up acessível.

## Assets a produzir (qualidade)
- Veículo lateral envelopado em ≥ 2880 px (alfa) + foto real do mesmo veículo SEM arte, mesmo ângulo e luz (hoje a versão sem arte é gerada por script).
- Mão com espátula com antebraço mais longo (até o cotovelo), ≥ 3000 px, mesmo lado — permite espátula menor em relação ao carro.
- Rolo de vinil em ≥ 4000 px de largura: hoje a foto de 1671 px é exibida a ~2× a tela e perde nitidez.
- Fotos de produção (impressora, plotter, aplicação) para "Impressão digital"; material visual para "Marketing de performance".
- Originais em alta (≥ 2400 px) de todo o portfólio.

## Entrega 2 (29/11/2026) — implementado
- Galeria (`src/scenes/gallery.ts`): trilha horizontal com pin no desktop (scroll vertical move a trilha), alturas variadas, parallax interno e escala pela distância ao centro; mobile/reduced com rolagem nativa + snap. Filtros: Eventos, Fachadas, Letreiros, Envelopamento, Adesivos (Impressão digital e Comunicação visual ficam fora até haver fotos). Lightbox `<dialog>` com setas, Esc e arrastar.
- Backdrop PRO (`src/scenes/event.ts`): treliça em X com a geometria real (módulos 75 × 75 cm; 2–6 × 3), abre ancorada no chão, travas acendem, tecido desce. Seletor de tamanhos (escala fixa cm→px, comparável). Arte do tecido = marca Grupo PRO (demonstração, não é trabalho de cliente). Foto real da estrutura como detalhe. Vídeo de montagem (`public/video`, preload none).
- Store (`src/content/products.ts`): Backdrop PRO, Balcão PRO, Banner Roll-up, Tecido Oxford, Porta Menu Expositor Ajustável. Displays ficou fora (sem produto/foto confirmados).
- Tabela comercial: dados em `src/content/pricing.json` (4 linhas: Backdrop, Combo com Balcão, Blackout, Tecidos e reposição × 5 tamanhos). Sem preços publicados → "Valor sob consulta"; pedido montado (linha, tamanho, quantidade) vai para o WhatsApp. Valores observados ficam só em `docs/REFERENCIA-COMERCIAL.md`.
- #SOMOSPRO sem números; contato com formulário → WhatsApp (nada armazenado); footer completo; Banner Roll-up como botão de voltar ao topo.
- `privacidade.html`: rascunho técnico fiel ao funcionamento do site — **revisar com assessoria jurídica**.
- Analytics: + evento `generate_lead`/`Lead` no envio do formulário.

## Revisão visual 3 (29/11/2026)
- Faixa branca lateral = barra de rolagem nativa clara: `html` com fundo `--ink` e barra de rolagem escura (thin/webkit).
- Veículo trocado pela lateral DIREITA real (protótipo b64-10, logo legível, sem espelhar); sai pela direita. Pista mantém a orientação original (entrada pela direita, curva à direita, longe do título) — pedido do cliente.
- Pista continua 1,6 tela após a sede; o carro segue andando enquanto o rolo cobre a cena (sem final abrupto).
- Rolo: sobe pela esquerda (topo da foto = ponta natural; base cortada sempre abaixo da tela; teste automático), máscara antes do cilindro (rolo inteiro), material sai pelas costas do rolo.
- Galeria e abertura revelada pelo rolo em grafite `#0d1110` com luz verde (`--gallery-bg`); chips e legendas claros.
- Backdrop PRO: composição sobe (respiro inferior 16vh).
- Ordem: Eventos → Tabela comercial → Store (teste automático).
- #SOMOSPRO: foto dos sócios assentada na divisa preto/verde (0 px), sede desce para compor; sem parallax nos sócios.
- Asset a substituir para acabamento final: rolo de vinil em ≥ 4000 px e, idealmente, foto com o antebraço entrando pela direita em ângulo (hoje o braço atravessa a tela ao entrar); lateral direita do veículo em ≥ 2880 px (fonte atual 1200 px).

## Correções mobile (29/11/2026)
- Pista: as paradas eram retiradas do mundo na troca de breakpoint (limpeza do matchMedia) → agora reinseridas em cada contexto (teste `tests/breakpoint.spec.ts`). No celular a primeira parada vem logo após o título e o espaçamento é 0,6 tela: sempre há um serviço ao lado da pista (verificado de 14% a 80% do percurso).
- Backdrop PRO no celular: área da estrutura com altura garantida (≥ 30svh), travas/pinos/barras proporcionais ao módulo, seletor de tamanhos em uma linha; em telas baixas (≤ 700px de altura) as especificações saem para os botões caberem.
- Animações com stagger em scrub usam estado inicial explícito (gsap.set + to): `from()` com stagger só escondia o primeiro item.

## Polimento final (29/11/2026)
- Tokens novos em `tokens.css`: escala de títulos (`--t-h2`, `--t-h2c`, `--t-h3`, `--t-h4`, `--t-mobile-h2`), ritmo vertical `--sec-y`, sombras `--shadow-dark`/`--shadow-light`, `--radius`. Seções em fluxo (tabela, Store, #SOMOSPRO, contato, footer) usam o mesmo respiro.
- Botões: altura padrão 48px, `--sm` 42px (header e cartões), `--lg` 56px; foco com offset consistente.
- Tabela: cabeçalho de colunas no desktop (Modelo · Largura em escala · Medidas · Indicação · Valor).
- Footer: rótulos de coluna padronizados (caixa alta, espaçamento), base alinhada ao centro.
- Verificado: nenhum link interno quebrado, nenhuma imagem com erro, nenhum erro de console.

## Pré-publicação (29/11/2026)
- SEO: canonical/OG/JSON-LD usam `%VITE_SITE_URL%` (Vite) — domínio em `SITE-NOVO/.env.production` (a confirmar). `sitemap.xml`/`robots.txt` gerados por plugin no `vite.config.ts`. Ícones e `og-image.jpg` por `scripts/build-meta.mjs` (logo e veículo reais).
- `404.html` e `privacidade.html` (noindex) como entradas do build.
- Consentimento (`src/lib/consent.ts`): pixels só após escolha; categorias medição/marketing; Consent Mode v2 padrão negado; revogação recarrega a página; escolha em `localStorage` (`gp-consent-v1`). Testes visuais partem de escolha gravada (`tests/consent-state.json`); aviso testado em `tests/consent.spec.ts`.
- Regra global `[hidden] { display: none !important; }` (o `display` de componentes anulava o atributo).
- Checklist, pendências jurídicas/comerciais e backup/rollback: `docs/PUBLICACAO.md`.

## Acabamento visual (29/11/2026)
- Títulos de cena mais leves: `--t-h2` menor, peso `--w-display` 740, line-height 0.98, mais respiro até o texto de apoio. Títulos das paradas da pista com peso 650.
- Fotos de trabalhos (pista, abertura da galeria, galeria) com `--radius-media` 14px.
- Brilho verde suave (`--glow`): estúdio do veículo, luz que acompanha o carro na pista (`.road__glow`), Backdrop PRO, #SOMOSPRO e footer.
- Pretos com leve tom verde (`--ink #0b0e0d`, `--film #0f1412`).
- Passagens: classe `.sheet` (tabela, #SOMOSPRO, footer sobem com cantos de 32px sobre o bloco anterior); Backdrop entra com o grafite da galeria; Store com divisor em degradê. Contato permanece reto para manter os sócios na divisa.

## Entrada da tabela/Store (29/11/2026)
- Divisória ondulada em 3 camadas (`.wave` no topo de `#tabela`): luz verde translúcida, cinza muito claro e, na frente, o gelo da própria seção com fio de luz na borda. Sem sombra borrada (vazava para a seção). Substitui a "folha" arredondada na tabela; Store segue gelo.
- `--wave-h` (48–104px) reservado no rodapé da cena do Backdrop PRO; em telas baixas: tamanhos compactos em uma linha, detalhe da estrutura oculto (desktop ≤ 820px de altura) e "Ver montagem" como botão redondo com ícone (celular ≤ 700px), mantendo `aria-label`. Folga botões→onda medida: 1440×900 28px, 1280×720 6px, Pixel 7 14px, iPhone SE 10px.

## Backdrop PRO e contato (29/11/2026)
- Backdrop PRO: esquerda = texto, tamanhos e botões; centro = Backdrop (protagonista); direita = 3 fotos reais de apoio empilhadas (`bk-prova-estrutura`, `foto-44` tecido, `bk-prova-bag`) com cantos suaves e legendas que absorvem as especificações. Celular: as 3 fotos em faixa horizontal (somem em telas ≤ 700px de altura).
- Contato: atendente (`bk-atendente`) assentada na base da seção verde, na coluna de texto, ao lado do formulário; no celular entre contatos e formulário.

## Hero e "Sua marca em movimento" (29/11/2026)
- Títulos em caixa mista, peso 630, sem expansão (`font-stretch: 100%`), ~30% menores; "presença." segue verde. Hero: copy limitada a `min(38vw, 640px)`; folga medida título→fotos: 1440 119px, 1280 193px, 1920 245px.
- Brilho verde-escuro suave no fundo do hero (camadas radiais no `.hero__shade`).
- Celular: copy entra no fluxo; parede inclinada ocupa o espaço acima e esmaece antes do texto (folga 0, sem sobreposição); telas ≤ 700px de altura com botões lado a lado.

## Backdrop PRO (3 colunas) e contato (texto | atendente | formulário) — 29/11/2026
- Backdrop: direita = 5 características em texto + 3 miniaturas 1:1 lado a lado (estrutura, tecido `foto-44`, bag), raio 10px, ampliam no lightbox da galeria (`openLightbox` exportado de `gallery.ts`). Escala do produto: 90% da largura e 78% da altura da coluna central. Validado: os 5 tamanhos ficam dentro da coluna central sem cobrir texto, características ou botões (desktop 206→617px, laptop 183→549px, Pixel 7 115→345px).
- Celular: características em faixa horizontal + miniaturas 64px; em telas ≤ 700px de altura só as miniaturas saem.
- Contato: grade 1fr | 0.78fr | 1fr alinhada pela base; atendente na coluna central, base colada na transição para o footer (−2px, o footer sobe por cima); campos encolhem com a coluna; título proporcional. Celular: texto → formulário → atendente na base.

## Hero — meio-termo (29/11/2026)
- Título ~22% maior: `clamp(2.9rem, 5.5vw, 6.8rem)` (peso 630, caixa mista, 3 linhas); telas baixas `clamp(2.8rem, 5vw, 6.1rem)`; larguras 768–1180 `clamp(2.4rem, 4.8vw, 4rem)`. Bloco sobe (bottom 19vh / 15vh em telas baixas); copy até `min(46vw, 800px)`; brilho verde do fundo intensificado.
- Sem sobreposição título→fotos medida em loop, parallax máximo do mouse e início da rolagem: 1920 75px · 1440 19px · 1366 18px · 1280 46px · 1180 61px · 1024 50px · 900 36px · 800 33px.

## Contato — atendente no canto inferior direito (29/11/2026)
- Texto e contatos à esquerda; formulário ao centro/direita; atendente (`bk-atendente`) absoluta no canto inferior direito, mesa apoiada exatamente no início do footer (`--footer-lap` 32px / 22px no celular, medido 0px); avança ~80px sobre a margem lateral do formulário sem tocar campos/rótulos/botões/textos (validado pixel a pixel pela transparência da imagem).
- Legenda "Atendimento comercial Grupo PRO" (preta, peso 500) à esquerda da atendente, 10px acima do footer (medido); removida da posição anterior.
- Formas curvas em verde tonalizado (SVG, 3 camadas) atrás da atendente.
- Celular: texto → formulário → legenda → atendente apoiada no footer.

## Menu expandido refinado (29/11/2026)
- Caixa mista, peso 620, `font-size: clamp(1.7rem, min(4.3vw, 7vh), 4.4rem)` (largura e altura da tela); divisórias sutis, numeração, seta à direita, hover verde; brilho verde no fundo; centralizado descontando o header.
- Validado: as 6 opções inteiras sem rolar em 1920×1080 (70px, −27%), 1440×900 (62px, −33%), 1366×768 e 1280×720 (54/50px, −38%: limitado pela altura para caber). Celular: rolagem interna alcança o último item; reabre do início; header sólido com o menu aberto. Esc, foco e links preservados.

## Troca de imagens (29/11/2026)
- `scripts/build-images.mjs` agora regenera uma imagem quando o arquivo original em `assets/src` é mais novo que a versão em `public/img`. Para trocar uma foto: substituir o arquivo em `assets/src/...` com o mesmo nome e rodar `npm --prefix SITE-NOVO run images`.
- Sócios: nova foto (1410×1115, fundo transparente) com versões 500/1000px; continua assentada na divisa preto/verde.

## Backdrop PRO — base alinhada ao botão (29/11/2026)
- Desktop: área do produto sem recuo inferior → base do Backdrop = base do botão "Ver modelos e tamanhos" (medido 0px em 1920×876/1080, 1440, 1366, 1280, 1024; tamanhos 150/300/450). Linha de apoio e brilhos descem junto. Escala desconta o ganho de altura (tamanho mantido). Validado contra o texto real do título (o "BACKDROP" ultrapassa a própria coluna): sem toque, nem na coluna direita nem na onda.

## Versionamento (29/11/2026)
- Repositório Git na raiz `GRUPO-PRO/` (inclui `SITE-NOVO`, `REFERENCIA-ORIGINAL`, `docs`, `README.md`, `CLAUDE.md`). Privado no GitHub: `GRUPO-PRO-EXPERIENCE`, tag `v1.0.0-rc.1`.
- Versionados: fontes, `assets/src` (originais), `public/img` (gerados — o projeto roda após `npm ci` sem regenerar), vídeo, `package-lock.json`, `.env.production`/`.env.development` (só o domínio público). Fora: `node_modules`, `dist`, capturas de teste, `test-results`, `.env.local`.
- Node recomendado 22 LTS (`SITE-NOVO/.nvmrc`; `engines` >= 20.19 por exigência do Vite 8).

## 404 personalizada (29/11/2026)
- `SITE-NOVO/404.html` + `src/notfound.ts` + `src/styles/notfound.css`: mesma linguagem da pista do site — vista aérea, "404" como marcação de pavimento (alongada, dentro da faixa), barreira listrada verde/preta no fim da estrada e o carro da frota chegando (animação de 2,4s; estática com movimento reduzido). Título "Esta rota não leva a lugar nenhum.", botões Voltar ao início / WhatsApp e atalhos (Serviços, Portfólio, Backdrop PRO, Store, Contato). Celular: pista em cima, texto e ações embaixo. noindex. A hospedagem precisa servir este arquivo como página de erro.
