-- Perfil de acesso do cadastro: 'cliente' (padrão) ou 'admin'.
-- Fica numa coluna própria (fora do JSON editável) e só é alterado pela rota do servidor
-- /api/admin/perfil, que exige administrador. Cadastros existentes continuam 'cliente'.
alter table public.records add column if not exists perfil text not null default 'cliente';
alter table public.records drop constraint if exists records_perfil_chk;
alter table public.records add constraint records_perfil_chk check (perfil in ('cliente', 'admin'));
