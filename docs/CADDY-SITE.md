# Caddy: enviar /marca para o serviço do site

O serviço do site roda em `127.0.0.1:4414` (container `mm-site-site-1`). Hoje o Caddy envia **todo** o
`mmsystem.tech` para o Master (`127.0.0.1:4000`). Para o site funcionar, uma regra nova precisa vir **antes** da
que manda tudo ao Master, dentro do bloco `mmsystem.tech`:

```caddy
mmsystem.tech {
    # NOVO: o site (público, painel e API) é um serviço separado do Master.
    # `path /marca /marca/*` (e não /marca*) para não capturar /marcas ou /marcador.
    @site path /marca /marca/*
    handle @site {
        reverse_proxy 127.0.0.1:4414
    }

    # Já existente: todo o resto continua indo ao Master.
    handle {
        reverse_proxy 127.0.0.1:4000
    }
}
```

Depois de editar: `docker exec <container-do-caddy> caddy validate --config /etc/caddy/Caddyfile` e só então recarregar.
**Este arquivo é só instrução: nada foi aplicado na VPS.** O Caddy preserva o cabeçalho `Host` por padrão, o que o painel
precisa para conferir a origem das ações.

## Primeira subida

```bash
docker compose -f docker-compose.site.yml up -d --build
# criar a conta do painel (a senha é lida do ambiente ou digitada; nunca é impressa; mínimo 12 caracteres)
docker compose -f docker-compose.site.yml exec -e SITE_ADMIN_EMAIL=voce@exemplo.com site node --import tsx server/cli/create-admin.ts
```

## Backup (banco + imagens, mesma pasta datada)

```bash
docker compose -f docker-compose.site.yml exec site node --import tsx server/cli/backup.ts
```

Os backups ficam em `/data/backups` (7 mais recentes). **Copie para fora da VPS**: ficam no mesmo volume do site.
