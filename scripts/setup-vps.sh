#!/usr/bin/env bash
# Instala e publica o site da Laura M. numa VPS Ubuntu 24.04 (rodar como root).
#   1ª vez:  curl -fsSL https://raw.githubusercontent.com/NailLauraM/LauraM/main/scripts/setup-vps.sh | CERTBOT_EMAIL=seu@email bash
#   Ele prepara tudo, cria /srv/laura/.env vazio e PARA. Preencha o .env (nano /srv/laura/.env) e rode o MESMO comando de novo.
#   Para atualizar o site depois:  bash /srv/laura/scripts/setup-vps.sh
# É seguro rodar várias vezes. Nunca imprime segredos.
set -euo pipefail

DOMAIN="${DOMAIN:-lauranaildesigner.com}"
APP_DIR=/srv/laura
APP_USER=laura
REPO=https://github.com/NailLauraM/LauraM.git
CERTBOT_EMAIL="${CERTBOT_EMAIL:-}"

[ "$(id -u)" -eq 0 ] || { echo "Rode como root."; exit 1; }
export DEBIAN_FRONTEND=noninteractive

echo "==> Pacotes do sistema"
apt-get update -y
apt-get upgrade -y
apt-get install -y curl git nginx ufw fail2ban certbot python3-certbot-nginx ca-certificates gnupg

if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  echo "==> Node 22"
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
command -v pm2 >/dev/null || npm install -g pm2

echo "==> Firewall (só SSH, HTTP e HTTPS)"
ufw allow OpenSSH >/dev/null
ufw allow 'Nginx Full' >/dev/null
ufw --force enable >/dev/null
systemctl enable --now fail2ban >/dev/null 2>&1 || true

id "$APP_USER" >/dev/null 2>&1 || useradd -m -s /bin/bash "$APP_USER"

echo "==> Código"
if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" fetch -q origin main && git -C "$APP_DIR" reset -q --hard origin/main
else
  git clone -q "$REPO" "$APP_DIR"
fi
chown -R "$APP_USER:$APP_USER" "$APP_DIR"

if [ ! -f "$APP_DIR/.env" ]; then
  cp "$APP_DIR/.env.example" "$APP_DIR/.env"
  chown "$APP_USER:$APP_USER" "$APP_DIR/.env"; chmod 600 "$APP_DIR/.env"
  sed -i "s#^SITE_URL=.*#SITE_URL=https://$DOMAIN#" "$APP_DIR/.env"
  echo
  echo "PRONTO PARA O PASSO 2. Agora preencha os segredos:   nano $APP_DIR/.env"
  echo "(salvar: Ctrl+O, Enter; sair: Ctrl+X). Depois rode este mesmo comando de novo."
  exit 0
fi
chmod 600 "$APP_DIR/.env"

echo "==> Build"
sudo -u "$APP_USER" bash -c "cd $APP_DIR && npm ci --no-audit --no-fund && npm run build"

echo "==> Processo (pm2)"
sudo -u "$APP_USER" bash -c "cd $APP_DIR && (pm2 describe laura >/dev/null 2>&1 && pm2 delete laura || true) && pm2 start npm --name laura --update-env -- start -- -H 127.0.0.1 -p 3000 && pm2 save"
env PATH="$PATH:/usr/bin" pm2 startup systemd -u "$APP_USER" --hp "/home/$APP_USER" >/dev/null

echo "==> nginx"
cat >/etc/nginx/sites-available/laura <<NGINX
server {
  listen 80;
  server_name $DOMAIN www.$DOMAIN;
  client_max_body_size 3m;
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host \$host;
    proxy_set_header X-Real-IP \$remote_addr;
    proxy_set_header X-Forwarded-For \$remote_addr;
    proxy_set_header X-Forwarded-Proto \$scheme;
  }
}
NGINX
ln -sf /etc/nginx/sites-available/laura /etc/nginx/sites-enabled/laura
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

echo "==> Lembretes (cron a cada 5 min)"
cat >/usr/local/bin/laura-cron.sh <<'CRON'
#!/usr/bin/env bash
S=$(grep -E '^CRON_SECRET=' /srv/laura/.env | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'")
[ -n "$S" ] && curl -fsS -m 60 -H "Authorization: Bearer $S" http://127.0.0.1:3000/api/cron/lembretes >/dev/null
CRON
chmod 700 /usr/local/bin/laura-cron.sh
echo '*/5 * * * * root /usr/local/bin/laura-cron.sh' >/etc/cron.d/laura
chmod 644 /etc/cron.d/laura

echo "==> HTTPS (Let's Encrypt)"
if [ -z "$CERTBOT_EMAIL" ]; then
  echo "Falta CERTBOT_EMAIL=seu@email para emitir o certificado. Rode de novo com essa variável."; exit 1
fi
certbot --nginx -d "$DOMAIN" -d "www.$DOMAIN" --non-interactive --agree-tos -m "$CERTBOT_EMAIL" --redirect

echo
echo "FEITO. Teste: https://$DOMAIN"
