-- E-mails da prospecção (caixa contato@agenciamidie.com, Titan).
--
-- Cada e-mail é uma linha: os enviados pelo Garden (rascunho, enviando,
-- enviado, falhou, descartado) e as respostas lidas da caixa (recebido).
-- Quem envia e lê é o servidor do Garden, com a chave de serviço; a tela só
-- lê (RLS para usuário logado).

create type public.direcao_email as enum ('enviado', 'recebido');
create type public.status_email as enum (
  'rascunho',
  'enviando',
  'enviado',
  'falhou',
  'descartado',
  'recebido'
);

create table public.emails (
  id uuid primary key default gen_random_uuid(),
  -- nulo só em resposta que não deu para ligar a nenhum lead
  lead_id uuid references public.leads (id) on delete cascade,
  direcao public.direcao_email not null,
  status public.status_email not null,
  assunto text not null default '',
  corpo text not null default '',
  de text,
  para text,
  message_id text,
  in_reply_to text,
  referencias text,
  criado_por text,
  aprovado_por text,
  erro text,
  -- pediu para sair (resposta)
  pediu_saida boolean not null default false,
  criado_em timestamptz not null default now(),
  -- quando a vaga do limite diário foi reservada (conta no limite)
  reservado_em timestamptz,
  enviado_em timestamptz,
  -- data da resposta no cabeçalho do e-mail
  recebido_em timestamptz
);

-- Ler a caixa duas vezes não duplica resposta; e o Message-ID liga a
-- resposta ao e-mail original.
create unique index emails_message_id_unico on public.emails (message_id)
  where message_id is not null;
create index emails_lead on public.emails (lead_id, criado_em desc);
create index emails_status on public.emails (status, criado_em desc);
create index emails_reservado on public.emails (reservado_em)
  where status in ('enviando', 'enviado');

-- Reserva uma vaga do limite diário para um e-mail, numa operação travada:
-- dois envios ao mesmo tempo não passam do limite. Conta o que está
-- "enviando" ou "enviado" desde o início do dia (Brasília, vem de quem
-- chama). Envio que falhar vira "falhou" e devolve a vaga sozinho.
-- Devolve quantas vagas sobram depois desta, ou -1 se o limite acabou.
create function public.reservar_envio_email(p_email_id uuid, p_limite integer, p_inicio_dia timestamptz)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  usados integer;
begin
  perform pg_advisory_xact_lock(hashtext('garden_limite_email'));
  select count(*) into usados from emails
    where direcao = 'enviado' and status in ('enviando', 'enviado') and reservado_em >= p_inicio_dia;
  if usados >= p_limite then
    return -1;
  end if;
  update emails set status = 'enviando', reservado_em = now(), erro = null
    where id = p_email_id and status in ('rascunho', 'falhou');
  if not found then
    raise exception 'E-mail % não está pronto para envio', p_email_id;
  end if;
  return p_limite - usados - 1;
end;
$$;

revoke all on function public.reservar_envio_email(uuid, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.reservar_envio_email(uuid, integer, timestamptz) to service_role;

alter table public.emails enable row level security;
create policy "logado le emails" on public.emails for select to authenticated using (true);

grant select on public.emails to authenticated;
grant all on public.emails to service_role;
