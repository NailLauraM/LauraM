-- Busca de cadastro pelo celular usando o índice único já existente (clientes_whats_norm_uniq),
-- em vez de baixar todos os clientes a cada requisição. Só cria uma função (não destrutivo);
-- acesso somente pelo servidor.
create or replace function public.cliente_por_fone(p text)
returns table (id text, data jsonb, secret text, perfil text)
language sql stable set search_path = public as $$
  select r.id, r.data, r.secret, r.perfil
  from records r
  where r.collection = 'clientes'
    and (case when length(regexp_replace(coalesce(r.data ->> 'whatsapp', ''), '\D', '', 'g')) in (12, 13)
                   and left(regexp_replace(r.data ->> 'whatsapp', '\D', '', 'g'), 2) = '55'
              then substr(regexp_replace(r.data ->> 'whatsapp', '\D', '', 'g'), 3)
              else regexp_replace(coalesce(r.data ->> 'whatsapp', ''), '\D', '', 'g') end)
      = (case when length(regexp_replace(coalesce(p, ''), '\D', '', 'g')) in (12, 13)
                   and left(regexp_replace(p, '\D', '', 'g'), 2) = '55'
              then substr(regexp_replace(p, '\D', '', 'g'), 3)
              else regexp_replace(coalesce(p, ''), '\D', '', 'g') end)
  limit 1;
$$;
revoke execute on function public.cliente_por_fone(text) from public, anon, authenticated;
