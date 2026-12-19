> **Atalho:** `scripts/setup-vps.sh` faz os passos abaixo sozinho numa VPS Ubuntu 24.04 (rodar como root). Rode uma vez (prepara e cria o `.env`), preencha o `.env`, rode de novo (build, pm2, nginx, cron, HTTPS).

# Subir na VPS (Ubuntu + nginx + pm2)

1. **Pré-requisitos**: Node 20+ (ou o exigido pelo Next), nginx, certbot, pm2. Domínio apontando para a VPS.
2. **Código**: `git clone` em `/srv/laura`, `cp .env.example .env`, preencher (permissão `chmod 600 .env`), `npm ci && npm run build`.
3. **Processo**: `pm2 start npm --name laura -- start -- -p 3000` e `pm2 save && pm2 startup`. Deixe o Next ouvindo só em `127.0.0.1` (`-H 127.0.0.1`).
4. **nginx** (o IP real e o Host PRECISAM ser repassados, senão o limite de tentativas e a checagem de origem falham):

```nginx
server {
  listen 443 ssl http2;
  server_name seu-dominio.com.br;
  # certificados do certbot ...
  client_max_body_size 3m;
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $remote_addr;   # sobrescreve: ninguém falsifica o IP
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
server { listen 80; server_name seu-dominio.com.br; return 301 https://$host$request_uri; }
```

5. **Lembretes (cron)**: `crontab -e` →
   `*/5 * * * * curl -fsS -H "Authorization: Bearer SEU_CRON_SECRET" https://seu-dominio.com.br/api/cron/lembretes >/dev/null`
6. **Mercado Pago**: webhook apontando para `SITE_URL/api/pix/webhook` (evento Pagamentos).
7. **Firewall**: liberar só 22, 80 e 443 (`ufw`). Nunca expor a porta 3000.
8. **Depois de subir**: abrir `/admin/configurar` (só funciona uma vez), conferir `curl -I` com os cabeçalhos de segurança e testar login, reserva e recuperação de senha.
