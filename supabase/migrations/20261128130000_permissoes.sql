-- Permissões explícitas por tabela.
--
-- Projetos novos do Supabase não liberam as tabelas para a API sozinhos.
-- Sem estas linhas, o usuário logado não via nenhum lead (a RLS nem chegava
-- a ser consultada). `anon` (visitante sem login) não recebe nada.

grant usage on schema public to authenticated, service_role;

grant select on public.funis to authenticated;
grant select, insert, update, delete on public.leads to authenticated;
grant select on public.lead_etapas_historico to authenticated;
grant select, insert on public.atividades to authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant usage on all sequences in schema public to authenticated;
