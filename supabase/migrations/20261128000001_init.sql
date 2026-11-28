-- Laura M. Nail Designer: banco real. Acesso SOMENTE pelo servidor (service role).
-- RLS ligada e sem policies para anon/authenticated: nenhuma chave pública lê ou escreve nada.

create table if not exists public.records (
  collection text not null,
  id text not null,
  data jsonb not null,
  secret text,                       -- hash da senha (clientes). Nunca devolvido pela API.
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (collection, id),
  constraint records_data_obj check (jsonb_typeof(data) = 'object')
);
create index if not exists records_col_upd_idx on public.records (collection, updated_at);
create index if not exists records_agenda_data_idx on public.records ((data ->> 'data')) where collection = 'agenda';
-- um celular = um cadastro
create unique index if not exists clientes_whats_uniq on public.records ((regexp_replace(data ->> 'whatsapp', '\D', '', 'g'))) where collection = 'clientes';

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists records_touch on public.records;
create trigger records_touch before update on public.records for each row execute function public.touch_updated_at();

-- cópia de segurança de tudo que é apagado/alterado (nunca perder cliente por engano)
create table if not exists public.records_history (
  hid bigserial primary key,
  quando timestamptz not null default now(),
  operacao text not null,
  collection text not null, id text not null, data jsonb
);
create or replace function public.records_audit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then insert into records_history (operacao, collection, id, data) values ('DELETE', old.collection, old.id, old.data);
  else insert into records_history (operacao, collection, id, data) values ('UPDATE', old.collection, old.id, old.data); end if;
  return null;
end $$;
drop trigger if exists records_audit_t on public.records;
create trigger records_audit_t after update or delete on public.records for each row execute function public.records_audit();

-- tentativas de login (limite contra adivinhação de senha)
create table if not exists public.login_attempts (
  chave text not null, quando timestamptz not null default now()
);
create index if not exists login_attempts_idx on public.login_attempts (chave, quando);

-- senha da administradora (hash scrypt), definida no primeiro acesso
create table if not exists public.admin_auth (
  id boolean primary key default true check (id),
  hash text not null, updated_at timestamptz not null default now()
);

-- webhook do Mercado Pago: evita processar o mesmo evento duas vezes
create table if not exists public.webhook_events (
  id text primary key, recebido_em timestamptz not null default now()
);

alter table public.records enable row level security;
alter table public.records_history enable row level security;
alter table public.login_attempts enable row level security;
alter table public.admin_auth enable row level security;
alter table public.webhook_events enable row level security;
revoke all on public.records, public.records_history, public.login_attempts, public.admin_auth, public.webhook_events from anon, authenticated;
revoke all on sequence public.records_history_hid_seq from anon, authenticated;

-- reserva atômica de horário: impede duas clientes no mesmo horário
create or replace function public.book_appointment(p jsonb) returns text
language plpgsql set search_path = public as $$
declare s int; e int; r record; rs int; re int;
begin
  perform pg_advisory_xact_lock(hashtext('agenda:' || (p ->> 'data')));
  s := split_part(p ->> 'hora', ':', 1)::int * 60 + split_part(p ->> 'hora', ':', 2)::int;
  e := s + (p ->> 'duracao')::int;
  for r in
    select data from records
    where collection = 'agenda' and data ->> 'data' = p ->> 'data' and data ->> 'status' <> 'cancelado'
      and not (data ->> 'pago' = 'nao' and data ? 'expira' and (data ->> 'expira')::timestamptz < now())
  loop
    rs := split_part(r.data ->> 'hora', ':', 1)::int * 60 + split_part(r.data ->> 'hora', ':', 2)::int;
    re := rs + (r.data ->> 'duracao')::int;
    if s < re and rs < e then return 'conflict'; end if;
  end loop;
  insert into records (collection, id, data) values ('agenda', p ->> 'id', p);
  return 'ok';
end $$;
revoke execute on function public.book_appointment(jsonb) from public, anon, authenticated;
revoke execute on function public.records_audit() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;

-- imagens do site (bucket público só para leitura; escrita só pelo servidor)
insert into storage.buckets (id, name, public) values ('site', 'site', true) on conflict (id) do nothing;

-- dados iniciais (a Laura edita tudo isso no painel)
insert into public.records (collection, id, data) values
  ('servicos', 'sv1', '{"id":"sv1","nome":"Esmaltação em gel","preco":80,"duracao":60,"fidelidade":true,"ativo":true}'),
  ('servicos', 'sv2', '{"id":"sv2","nome":"Alongamento em gel","preco":150,"duracao":150,"fidelidade":true,"ativo":true}'),
  ('servicos', 'sv3', '{"id":"sv3","nome":"Manutenção","preco":110,"duracao":120,"fidelidade":false,"ativo":true}'),
  ('adicionais', 'ad1', '{"id":"ad1","nome":"Nail art simples","preco":20,"duracao":20}'),
  ('adicionais', 'ad2', '{"id":"ad2","nome":"Decoração com pedrarias","preco":30,"duracao":30}')
on conflict (collection, id) do nothing;
