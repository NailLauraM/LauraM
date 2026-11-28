-- Lembretes por WhatsApp: registro de cada envio (1 por agendamento e tipo, nunca duplica).
-- Só cria tabela/índices (não destrutivo). Acesso somente pelo servidor.
create table if not exists public.lembretes_envios (
  id bigserial primary key,
  agendamento_id text not null,
  tipo text not null check (tipo in ('24h', '3h')),
  telefone text,
  mensagem text,
  status text not null default 'enviando' check (status in ('enviando', 'enviado', 'falhou')),
  erro text,
  provider_id text,
  tentativas int not null default 1,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  enviado_em timestamptz
);
create unique index if not exists lembretes_envios_uniq on public.lembretes_envios (agendamento_id, tipo);
create index if not exists lembretes_envios_recente_idx on public.lembretes_envios (criado_em desc);
alter table public.lembretes_envios enable row level security;
revoke all on public.lembretes_envios from anon, authenticated;
revoke all on sequence public.lembretes_envios_id_seq from anon, authenticated;
