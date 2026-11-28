# Laura M. Nail Designer

Next.js 16 + Supabase. Todo acesso ao banco é feito por rotas de servidor (`app/api`) com a chave de serviço; o navegador nunca recebe chave de banco.

1. Banco: aplicar `supabase/migrations/20261128000001_init.sql` (RLS ligada, sem policies públicas).
2. Variáveis de ambiente: ver `.env.example`.
3. Primeiro acesso da administradora: abrir `/admin/configurar` e criar a senha com o `ADMIN_SETUP_CODE`.
4. Pix: definir `MP_ACCESS_TOKEN` e `MP_WEBHOOK_SECRET`; no painel do Mercado Pago apontar o webhook para `SITE_URL/api/pix/webhook` (evento Pagamentos).
5. Recuperação de senha: aplicar `supabase/migrations/20261128000002_password_resets.sql`. Variáveis: `SITE_URL`, `ADMIN_RECOVERY_EMAIL` (e-mail da administradora) e **uma** forma de envio: `RESEND_API_KEY` + `MAIL_FROM`, ou SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`; ex.: Gmail com senha de app).
6. Painel do cliente e perfis: aplicar `supabase/migrations/20261128000003_perfil_cliente.sql` (coluna `perfil`; cadastros existentes seguem como `cliente`). Sem essa migração o login e a leitura de clientes falham.
7. Lembretes por WhatsApp (passo a passo da Meta em `docs/whatsapp-meta.md`): aplicar `supabase/migrations/20261128000006_lembretes.sql`. O agendador é a rota `GET /api/cron/lembretes`, que precisa ser chamada a cada ~5 min com o header `Authorization: Bearer <CRON_SECRET>`. A Vercel Hobby só aceita cron diário (por isso não há `vercel.json` com cron): use um agendador externo gratuito (ex.: cron-job.org), o `pg_cron` do Supabase, ou o plano Pro (aí basta criar `vercel.json` com `{"crons":[{"path":"/api/cron/lembretes","schedule":"*/5 * * * *"}]}`). Variáveis: `CRON_SECRET` (texto longo) e `WHATSAPP_PROVIDER` (ver `lib/server/whatsapp.ts`; `simulacao` só registra, sem enviar). Sem provedor, o agendador não envia nem registra nada.
