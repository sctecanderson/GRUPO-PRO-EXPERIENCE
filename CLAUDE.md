# CLAUDE.md — Grupo PRO Experience

Contexto rápido para continuar o projeto com o Claude Code.

## Onde está cada coisa
- Site: `SITE-NOVO/` (Vite + TS + GSAP/ScrollTrigger + Lenis). Comandos no `README.md`.
- Memória do projeto (ler sob demanda, não tudo de uma vez): `docs/CHECKPOINT.md` (estado atual) → `docs/DECISIONS.md` (decisões e medições) → `docs/PUBLICACAO.md` (checklist e pendências).
- Dados editáveis: `SITE-NOVO/src/content/` (portfólio, serviços, produtos, contatos, `pricing.json`).

## Regras
- `REFERENCIA-ORIGINAL/` é somente consulta. O `index.html` dela tem ~4 MB de base64: nunca ler inteiro, usar busca direcionada.
- Design, animações e ordem narrativa estão **aprovados**: alterações apenas pontuais e pedidas.
- Não inventar preços, números institucionais, clientes ou informações jurídicas. Preços só via `pricing.json`.
- Não fazer deploy, não alterar DNS e não tocar na campanha `backdrop.grupopro.art.br` sem autorização explícita.
- Identidade: verde `#5CE5BB` (logo), preto/grafite com leve tom verde, gelo `#ECEEEC`; amarelo só em campanhas. Títulos em caixa mista, peso ~620–650.
- Imagens: originais em `assets/src`, versões otimizadas via `npm run images` (não editar `public/img` à mão).
- Toda mudança visual: validar com Playwright em desktop, laptop e mobile (`npm test` ou spec específico) e registrar em `docs/DECISIONS.md`.

## Cenas (src/scenes)
hero → wrap (veículo + espátula) → road (pista de serviços + rolo) → gallery → event (Backdrop PRO) → store (tabela + Store) → closing (#SOMOSPRO, contato, footer).
