# Caddy: site em www.mmsystem.tech (opção C da Fase 6)

**Só instrução. Nada foi aplicado na VPS.** Estado lido em 2026-11-06 (somente leitura, terminal web da Hostinger):

- Caddyfile em `/etc/caddy/Caddyfile` (34 linhas, Caddy no host, não em contêiner). Há backups `Caddyfile.bak-*` na mesma pasta.
- Bloco atual do www: `www.mmsystem.tech { redir https://mmsystem.tech{uri} permanent }`. É um **301**: navegadores e buscadores que já o viram podem seguir indo ao apex. Esse bloco é o que será trocado.
- `mmsystem.tech` faz `reverse_proxy 127.0.0.1:4000` (Master, contêiner `saas-core-app-1`). Não há regra de `/comercial` no Caddy; quem atende é o Master. Não mexer.
- Outros blocos: `pubx.mmsystem.tech` e `comandiva.mmsystem.tech` (porta 3000, MinIO em 9000). Não mexer.
- DNS (hPanel): `www` é CNAME para `mmsystem.tech` (TTL 300), que aponta para 179.198.105.53. **Não precisa mudar DNS.**
- Portas em uso: 3000, 3306, 3307, 4000, 9000-9001. A 4414 (usada nos testes) está livre na VPS.
- **Atenção:** a VPS vence em 2026-11-09. Sem renovar, Master, Comandiva e pubx saem do ar.

Antes de editar: copiar o Caddyfile para `Caddyfile.bak-AAAAMMDD`, aplicar, `caddy validate --config /etc/caddy/Caddyfile` e só então `systemctl reload caddy`. Para voltar: restaurar a cópia e recarregar.

```caddy
# NOVO: o site (público, painel em /admin e API) é um serviço separado do Master.
www.mmsystem.tech {
    # Links antigos do site comercial no www continuam funcionando: vão ao endereço de sempre.
    redir /comercial* https://mmsystem.tech{uri} temporary   # trocar por permanent só depois de ver o Caddyfile atual (301 fica em cache)

    reverse_proxy 127.0.0.1:4414
}

# O bloco existente de mmsystem.tech (Master) fica como está.
```

Subida do serviço NA RAIZ (comando para rodar **na VPS**, em bash; o mesmo valor no build e na execução; `SITE_ORIGIN` é obrigatório, sem ele o serviço não sobe):

```bash
SITE_BASE=/ SITE_ORIGIN=https://www.mmsystem.tech docker compose -f docker-compose.site.yml up -d --build
```

No `.env` do compose guarde `SITE_BASE=/` e `SITE_ORIGIN=https://www.mmsystem.tech` para não depender de variável solta.

Pontos de atenção:
- **DNS:** o registro do `www` precisa apontar para a VPS (ação do dono). O certificado sai sozinho pelo Caddy.
- **Painel:** fica em `https://www.mmsystem.tech/admin`. O cookie do painel não tem `Domain`, então não vai para o `mmsystem.tech` (Master).
- **Indexação:** continua `noindex` até o portão 6B.
- `/robots.txt`, `/sitemap.xml` e `/favicon.ico` ainda dão 404 simples (entram no portão 6B).
