-- Telefone único ignorando máscara e o 55 do Brasil (+55 85 99999-9999 = (85) 99999-9999),
-- e Instagram único (minúsculas, sem @). Conferido antes: não havia duplicados.
-- Só cria índices (o índice antigo clientes_whats_uniq continua, sem conflito).
create unique index if not exists clientes_whats_norm_uniq on public.records ((
  case when length(regexp_replace(coalesce(data ->> 'whatsapp', ''), '\D', '', 'g')) in (12, 13)
            and left(regexp_replace(data ->> 'whatsapp', '\D', '', 'g'), 2) = '55'
       then substr(regexp_replace(data ->> 'whatsapp', '\D', '', 'g'), 3)
       else regexp_replace(coalesce(data ->> 'whatsapp', ''), '\D', '', 'g') end
)) where collection = 'clientes';
create unique index if not exists clientes_instagram_uniq on public.records ((
  lower(regexp_replace(btrim(data ->> 'instagram'), '^@', ''))
)) where collection = 'clientes' and coalesce(btrim(data ->> 'instagram'), '') not in ('', '@');
