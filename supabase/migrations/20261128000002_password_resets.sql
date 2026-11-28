-- Recuperação de senha: tokens de uso único, guardados só como hash (sha-256), com expiração.
create table if not exists public.password_resets (
  token_hash text primary key,
  kind text not null check (kind in ('client', 'admin')),
  ref text not null,                 -- id do cliente (records.id) ou 'admin'
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists password_resets_ref_idx on public.password_resets (kind, ref);
alter table public.password_resets enable row level security;
revoke all on public.password_resets from anon, authenticated;

-- consome o token de forma atômica: só uma chamada consegue usar o mesmo token
create or replace function public.consume_password_reset(p_hash text) returns table (kind text, ref text)
language sql set search_path = public as $$
  update password_resets set used_at = now()
  where token_hash = p_hash and used_at is null and expires_at > now()
  returning password_resets.kind, password_resets.ref;
$$;
revoke execute on function public.consume_password_reset(text) from public, anon, authenticated;
