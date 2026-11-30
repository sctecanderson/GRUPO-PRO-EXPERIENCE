# Publicação — Grupo PRO Experience 2026

Status em 29/11/2026: **pronto tecnicamente, aguardando confirmações**. Nenhum deploy foi feito.

## 1. Pronto
- Build de produção: `npm --prefix SITE-NOVO run build` → `SITE-NOVO/dist/` (site estático; servir na raiz do domínio — caminhos `/img`, `/video` são absolutos).
- SEO: title, description, canonical, Open Graph + Twitter Card (`og-image.jpg` 1200×630), favicon/apple-touch-icon, JSON-LD `LocalBusiness` só com dados publicados pela empresa.
- `sitemap.xml` e `robots.txt` gerados no build a partir de `VITE_SITE_URL` (`SITE-NOVO/.env.production`).
- `404.html` (noindex) e `privacidade.html` (noindex).
- WhatsApp: todos os links usam `wa.me/5547992911559` com mensagem preenchida (verificado por teste).
- Consentimento de cookies: nenhum pixel carrega antes da escolha; medição (GA4, Clarity) e marketing (Google Ads, Meta Pixel) separados; Google Consent Mode v2 com padrão negado; reabrir em "Preferências de cookies" no footer. Pixels só carregam no domínio `*.grupopro.art.br`.
- Conversões: `contact_whatsapp` / `Contact` (cliques em WhatsApp) e `generate_lead` / `Lead` (formulário), disparados só se a ferramenta foi autorizada.
- Dependências de produção: gsap 3.15.1, lenis 1.3.29, @fontsource-variable/archivo e inter (fontes auto-hospedadas). `npm audit --omit=dev`: 0 vulnerabilidades. Nenhuma referência a localhost no `dist`.
- Testes: `npx playwright test` — 27/27 (desktop 1440, laptop 1280, Pixel 7).

## 2. Depende de confirmação (não inventado)
| Item | Situação |
|---|---|
| Domínio definitivo | Configurado como `https://grupopro.art.br` em `.env.production`. Confirmar; se mudar, editar a linha e refazer o build. |
| Hospedagem | Indefinida. Precisa servir `404.html` como página de erro (Netlify/Cloudflare Pages fazem automático; Apache: `ErrorDocument 404 /404.html`). |
| Preços e condições | `SITE-NOVO/src/content/pricing.json` com `published: false`. Valores observados só em `docs/REFERENCIA-COMERCIAL.md`. |
| Política de privacidade | Rascunho técnico fiel ao site. **Revisão jurídica obrigatória.** Falta: nome/contato do encarregado (DPO), prazo de retenção, base legal por finalidade. |
| Termos de venda/troca | Necessários se a tabela publicar preços ou houver venda online. Não existem. |
| Números institucionais | Anos de empresa e quantidade de projetos fora do site até confirmação. |
| Produto "Displays" | Fora da Store (sem produto/foto confirmados). |
| GTM | Nenhum contêiner encontrado; site usa gtag direto. Confirmar se há contêiner oficial. |
| Meta/Google: verificação de domínio | Se as contas exigirem verificação no novo domínio, incluir meta-tag/arquivo fornecido pelas plataformas. |
| Assets em alta | Rolo de vinil ≥ 4000 px; lateral direita do veículo ≥ 2880 px; originais do portfólio ≥ 2400 px. |

## 3. Checklist de publicação
1. [ ] Confirmar domínio e hospedagem; ajustar `.env.production`.
2. [ ] Revisão jurídica da política de privacidade e do aviso de cookies.
3. [ ] Decidir preços (ou manter "sob consulta").
4. [ ] `npm ci && npm run images && npm run build` dentro de `SITE-NOVO/`; `npx playwright test`.
5. [ ] Publicar primeiro em **ambiente de homologação** (ex.: subdomínio temporário) e validar em celular real (iOS e Android).
6. [ ] Conferir no homologação: aviso de cookies, eventos no GA4 DebugView e Meta Events Manager (após consentir), formulário → WhatsApp, 404, `robots.txt`, `sitemap.xml`.
7. [ ] Executar o backup (seção 4) antes de apontar o domínio.
8. [ ] Publicar no domínio definitivo; reduzir TTL do DNS para 300 s 24 h antes.
9. [ ] Pós-publicação: Search Console (enviar sitemap), teste de compartilhamento (Open Graph), monitorar Clarity/GA4 nas primeiras 48 h.

## 4. Backup e rollback
**Escopo atual em produção (não alterar até a autorização):**
- `backdrop.grupopro.art.br` — campanha Black Week (página em construtor hospedado, assets em `/__l5e/`). Válida até 30/11/2026.
- `grupopro.art.br` — site institucional WordPress (2023).

**Backup (antes de qualquer troca):**
1. WordPress: exportar arquivos (`wp-content`) e banco de dados pelo painel da hospedagem; guardar também uma cópia estática (ex.: wget/HTTrack) para consulta.
2. Black Week: exportar/duplicar o projeto no construtor de origem; salvar HTML renderizado e lista de assets; registrar configurações de domínio (DNS, CNAME) e IDs de pixels.
3. Registrar o estado atual do DNS (capturas/arquivo de zona) dos dois domínios.

**Estratégia:**
- O novo site entra em `grupopro.art.br`; `backdrop.grupopro.art.br` **permanece intacto** durante e após a campanha até decisão (sugestão: depois de 30/11, redirecionar 301 para `https://grupopro.art.br/#tabela`, somente com autorização).
- Rollback do site institucional: restaurar o apontamento DNS/arquivos anteriores (TTL baixo permite reverter em minutos) ou republicar o backup do WordPress.
- Rollback da campanha: nada a fazer — o subdomínio não é tocado nesta publicação.

## 5. Código-fonte
- Repositório **privado**: `https://github.com/sctecanderson/GRUPO-PRO-EXPERIENCE` — branch `main`, tag `v1.0.0-rc.1` (pré-publicação).
- O deploy deve partir de uma tag/commit deste repositório: `cd SITE-NOVO && npm ci && npm run build` → publicar o conteúdo de `SITE-NOVO/dist/`.
