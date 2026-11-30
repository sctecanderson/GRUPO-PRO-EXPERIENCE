# Grupo PRO Experience 2026

Site institucional e comercial do **Grupo PRO Comunicação Visual** (Brusque/SC): uma experiência narrativa guiada pelo scroll, com hero de portfólio, envelopamento de veículo, jornada pelos serviços, galeria, Backdrop PRO, tabela comercial, Store, #SOMOSPRO e contato.

**Status:** desenvolvimento visual finalizado — versão de pré-publicação `v1.0.0-rc.1`. Nenhum deploy foi feito.

## Stack
- [Vite 8](https://vite.dev) + TypeScript (sem framework de UI), HTML estático em `index.html`
- [GSAP 3](https://gsap.com) + ScrollTrigger (animações por scroll) · [Lenis](https://lenis.darkroom.engineering) (scroll suave só no desktop)
- Fontes auto-hospedadas: Archivo (eixo de largura) e Inter via `@fontsource-variable`
- Imagens AVIF/WebP geradas com `sharp` · testes visuais com [Playwright](https://playwright.dev)

## Estrutura
```
GRUPO-PRO/
├─ SITE-NOVO/                 # o site (projeto Node)
│  ├─ index.html              # página principal (marcação semântica das cenas)
│  ├─ privacidade.html, 404.html
│  ├─ src/
│  │  ├─ main.ts              # inicialização
│  │  ├─ scenes/              # uma cena por arquivo: hero, wrap (veículo), road (pista + rolo), gallery, event (Backdrop PRO), store, closing
│  │  ├─ components/header.ts # menu
│  │  ├─ lib/                 # motion (GSAP/Lenis), media, registro, consent (cookies), analytics
│  │  ├─ content/             # DADOS: portfolio, services, products, site, pricing.json
│  │  └─ styles/              # tokens.css + um CSS por cena
│  ├─ assets/src/             # fotos originais (proto = extraídas do protótipo; web = sites do Grupo PRO; gen = geradas)
│  ├─ public/                 # servido na raiz: img/ (gerado), video/, ícones, og-image.jpg
│  ├─ scripts/                # build-images.mjs, normalize-vehicle.mjs, build-meta.mjs (imagem OG)
│  └─ tests/                  # Playwright (visual, seções, cookies, breakpoint)
├─ REFERENCIA-ORIGINAL/       # protótipo anterior — SOMENTE consulta, não editar
├─ docs/                      # DECISIONS, CHECKPOINT, PUBLICACAO, REFERENCIA-COMERCIAL, fase-01/
├─ CLAUDE.md                  # instruções para continuar com o Claude Code
└─ .claude/launch.json        # servidor de preview do Claude Code
```

## Pré-requisitos
- **Node.js 22 LTS** (mínimo 20.19; versão em `SITE-NOVO/.nvmrc`) e npm
- Git

## Clonar e executar em outro computador
```bash
git clone https://github.com/sctecanderson/GRUPO-PRO-EXPERIENCE.git
cd GRUPO-PRO-EXPERIENCE/SITE-NOVO
npm ci
npm run dev            # http://127.0.0.1:5173
```
As imagens otimizadas (`public/img`) já estão versionadas; não é preciso gerá-las para rodar.

## Comandos (dentro de `SITE-NOVO/`)
| Comando | O que faz |
|---|---|
| `npm run dev` | servidor local em http://127.0.0.1:5173 |
| `npm run build` | verificação de tipos + build de produção em `dist/` (inclui sitemap.xml e robots.txt) |
| `npm run preview` | serve o `dist/` em http://127.0.0.1:4173 |
| `npm run images` | regenera AVIF/WebP em `public/img` (só o que mudou em `assets/src`) |
| `node scripts/build-meta.mjs` | regenera `og-image.jpg` (sobrescreve; só com aprovação) |
| `npx playwright install chromium` | instala o navegador dos testes (uma vez por máquina) |
| `npm test` | testes visuais e funcionais (desktop 1440, laptop 1280, Pixel 7) |

Trocar uma foto: substitua o arquivo em `assets/src/...` mantendo o nome e rode `npm run images`.

## Variáveis de ambiente
Veja `SITE-NOVO/.env.example`. Única variável: `VITE_SITE_URL` (domínio definitivo, usado em canonical, Open Graph, JSON-LD, sitemap e robots).
- `.env.production` → `https://grupopro.art.br` (**a confirmar**)
- `.env.development` → `http://127.0.0.1:5173`

Não há segredos no projeto. IDs de GA4/Ads/Meta/Clarity ficam em `src/lib/analytics.ts` e só carregam no domínio de produção, após consentimento de cookies.

## Temas e acessibilidade
- **Temas:** escuro (padrão) e claro, alternados pelo botão sol/lua do header. Tokens em `src/styles/tokens.css`; tema claro em `src/styles/theme.css` (redefine os tokens só em header, menu, galeria, abertura do rolo, #SOMOSPRO, footer, privacidade e 404 — cenas cinematográficas mantêm as cores; Store/tabela já são claras).
- **Painel de acessibilidade** (botão com o símbolo universal no header): tamanho do texto 90–130%, fonte de fácil leitura, espaçamento ampliado, alto contraste, destacar links, cursor ampliado, tema e animações (Automático = segue o sistema / Ativadas / Desativadas). Código: `src/components/a11y.ts`, `src/styles/a11y.css`.
- **Preferências:** `localStorage` (`gp-prefs`), aplicadas por um script inline no `<head>` de cada página antes da primeira pintura (sem flash). Mesma lógica em `src/lib/prefs.ts`.
- **Animações:** um só controle — a classe `.rm` no `<html>` (sistema ou escolha do visitante); `reducedMotion()` em `src/lib/motion.ts` lê essa classe. Trocar a opção recarrega a página no mesmo trecho.
- **Testes:** `tests/a11y.spec.ts` (estrutura, áreas de toque, teclado, persistência, animações, contraste AA nos dois temas, texto ampliado sem rolagem horizontal em 7 tamanhos de tela).

## Dados comerciais
Preços e condições: `SITE-NOVO/src/content/pricing.json` (`published: false`, todos os preços `null` → "Valor sob consulta"). Para publicar, preencha os valores e troque `published` para `true`. Referência observada (não publicar sem confirmação): `docs/REFERENCIA-COMERCIAL.md`.

## Pendências para publicação
Detalhes e checklist em [`docs/PUBLICACAO.md`](docs/PUBLICACAO.md):
- confirmar domínio e hospedagem (servir `404.html`);
- revisão jurídica da política de privacidade e do aviso de cookies (DPO, retenção, base legal);
- preços/condições; números institucionais; produto "Displays"; contêiner GTM;
- assets em alta (rolo de vinil ≥ 4000px, lateral do veículo ≥ 2880px, originais do portfólio);
- backup do WordPress, da campanha Black Week (`backdrop.grupopro.art.br`, não alterar) e do DNS antes da troca.
