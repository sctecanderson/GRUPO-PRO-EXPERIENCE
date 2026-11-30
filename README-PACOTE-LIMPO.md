# SITE-NOVO — pacote limpo

O codigo e os assets de producao foram preservados sem alteracoes.

## Executar no Windows (PowerShell)

```powershell
npm.cmd ci
npm.cmd run dev
```

## Build

```powershell
npm.cmd run build
npm.cmd run preview
```

## Originais e testes

A pasta assets/src foi arquivada em GRUPO-PRO-ASSETS-ORIGINAIS.zip. Extraia esse ZIP dentro de SITE-NOVO para recuperar os originais antes de usar scripts de regeneracao de imagens. O arquivo assets/src/proto/b64-05.webp ja estava ausente no ZIP de origem; recupere-o antes de rodar npm run images. As imagens de producao em public foram mantidas. O build normal nao chama esses scripts. Capturas de testes e dist sao gerados novamente pelos comandos correspondentes.

## Git

Este pacote nao inclui a pasta .git nem a documentacao externa a SITE-NOVO. Preserve o repositorio existente e seus docs. O .gitignore nao remove arquivos ja rastreados: revise git status e remova do indice os arquivos gerados ou originais arquivados que ainda estejam rastreados, sem reescrever o historico.

## Publicacao

Confirme dominio, precos e condicoes comerciais antes do deploy. O pacote foi verificado por comparacao de arquivos e integridade ZIP; nao foi executado npm ci/build/test neste ambiente.
