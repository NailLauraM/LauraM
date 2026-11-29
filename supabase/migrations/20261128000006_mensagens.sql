-- Mensagens automáticas por WhatsApp: registro de cada envio (1 por agendamento e mensagem, nunca duplica).
-- Só cria tabela/índices (não destrutivo). Acesso somente pelo servidor.
create table if not exists public.mensagens_envios (
  id bigserial primary key,
  agendamento_id text not null,
  mensagem_id text not null,
  telefone text,
  texto text,
  status text not null default 'enviando' check (status in ('enviando', 'enviado', 'falhou')),
  erro text,
  provider_id text,
  tentativas int not null default 1,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  enviado_em timestamptz
);
create unique index if not exists mensagens_envios_uniq on public.mensagens_envios (agendamento_id, mensagem_id);
create index if not exists mensagens_envios_recente_idx on public.mensagens_envios (criado_em desc);
alter table public.mensagens_envios enable row level security;
revoke all on public.mensagens_envios from anon, authenticated;
revoke all on sequence public.mensagens_envios_id_seq from anon, authenticated;
