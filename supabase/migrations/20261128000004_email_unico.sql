-- Um e-mail = um cadastro (sem diferenciar maiúsculas/minúsculas nem espaços nas pontas).
-- Antes de aplicar, conferido: não existiam e-mails duplicados em 'clientes'.
create unique index if not exists clientes_email_uniq
  on public.records ((lower(btrim(data ->> 'email'))))
  where collection = 'clientes' and coalesce(btrim(data ->> 'email'), '') <> '';
