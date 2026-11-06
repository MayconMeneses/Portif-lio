# Site MM System Creator

Serviço **próprio** do site (separado do Painel Master e do sistema do restaurante). Tudo sob `/marca` por padrão; na Fase 6 pode morar na raiz de um subdomínio com `SITE_BASE=/` (ver abaixo).

| Parte | Onde | O que é |
|---|---|---|
| Site público | `index.html`, `src/` | React + Vite + Tailwind; lê `/marca/api/projects` |
| Painel de edição | `admin.html`, `src/admin/` | Bundle separado, login próprio (`/marca/admin`) |
| Servidor | `server/` | Express + zod + SQLite (`node:sqlite`) + `sharp` |
| Banco | `data/site.db` (`/data` no contêiner) | Migrations só aditivas em `server/migrations/` |
| Imagens | `data/media/` | WebP regravado em 800 e 1600 px, sem metadado |

## Comandos
```bash
npm install
npm run dev            # site em http://localhost:5190/marca/ (proxy de /marca/api e /marca/media para a porta 4414)
npm run server         # API e painel em http://localhost:4414/marca (usa ./data)
npm run build          # gera dist/ (site e painel)
npm test               # testes do servidor (cada arquivo cria o próprio banco em memória)
npm run site:create-admin   # SITE_ADMIN_EMAIL e SITE_ADMIN_PASSWORD (mín. 12 caracteres); a senha nunca é impressa
npm run site:backup    # banco (VACUUM INTO) + imagens, 7 mais recentes
```

## Publicação
`docker-compose.site.yml` (container, banco e volume próprios) e `docs/CADDY-SITE.md` (regra do Caddy e primeira subida).
Nada disso foi aplicado na VPS.

## Segurança em uma linha cada
- Endereços dos projetos: só `https://` absoluto ou caminho interno com uma barra.
- Imagem: tipo decidido pelos bytes (PNG, JPEG, WebP), no máximo 5 MB e 24 megapixels, regravada pelo servidor; SVG, GIF e HEIC recusados.
- Painel: senha com scrypt, sessão aleatória guardada como hash, cookie próprio `HttpOnly` e `SameSite=Strict`, JSON e origem obrigatórios.
- Contatos: sem IP nem user agent; apagados após 12 meses.

## Prefixo do site (`SITE_BASE`)

- Padrão `/marca`. Para a raiz do domínio use `SITE_BASE=/` (a barra, nunca vazio: o PowerShell antigo apaga variável vazia). Só `/` ou `/palavra` são aceitos; outro valor impede o serviço de subir.
- O MESMO valor vale no **build** (Vite) e na **execução** (servidor). Se divergirem, o servidor recusa servir o front e registra o motivo.
- `SITE_ORIGIN` (ex.: `https://www.mmsystem.tech`) define as canônicas; vem só da configuração, nunca do cabeçalho Host.
- Build da raiz sem tocar no `dist` normal: `SITE_BASE=/ npx vite build --outDir dist-root` (no Git Bash do Windows use `MSYS_NO_PATHCONV=1` antes, ou o `/` vira um caminho do disco).
- Na raiz os caminhos reservados são `/api`, `/media`, `/assets`, `/admin`, `/healthz` e `/version`.
