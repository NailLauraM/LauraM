# Laura M. Nail Designer

Next.js 16 + Supabase. Todo acesso ao banco é feito por rotas de servidor (`app/api`) com a chave de serviço; o navegador nunca recebe chave de banco.

1. Banco: aplicar `supabase/migrations/20261128000001_init.sql` (RLS ligada, sem policies públicas).
2. Variáveis de ambiente: ver `.env.example`.
3. Primeiro acesso da administradora: abrir `/admin/configurar` e criar a senha com o `ADMIN_SETUP_CODE`.
4. Pix: definir `MP_ACCESS_TOKEN` e `MP_WEBHOOK_SECRET`; no painel do Mercado Pago apontar o webhook para `SITE_URL/api/pix/webhook` (evento Pagamentos).
