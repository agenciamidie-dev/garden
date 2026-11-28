-- Modelos de e-mail em rotação (Configurações, aba E-mails).
--
-- Até 3 modelos ativos por toque da cadência (E-mail 1 e E-mail 2). O
-- envio em rotação escolhe o modelo ativo menos usado. Cada e-mail enviado
-- guarda o modelo e o toque; cada resposta guarda qual e-mail ela respondeu.
-- Assim o agente analista compara a taxa de resposta de cada modelo.

create type public.toque_email as enum ('email_1', 'email_2');

create table public.modelos_email (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 1 and 80),
  toque public.toque_email not null,
  assunto text not null check (length(trim(assunto)) between 1 and 200),
  corpo text not null check (length(trim(corpo)) between 1 and 10000),
  ativo boolean not null default true,
  criado_por text not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index modelos_email_toque on public.modelos_email (toque, ativo);

-- No máximo 3 ativos por toque, conferido no próprio banco (com trava, para
-- duas telas ou dois agentes ao mesmo tempo não passarem do limite).
create function public.limite_modelos_ativos() returns trigger
language plpgsql as $$
declare
  ativos integer;
begin
  new.atualizado_em := now();
  if new.ativo then
    perform pg_advisory_xact_lock(hashtext('garden_modelos_' || new.toque));
    select count(*) into ativos from modelos_email
      where toque = new.toque and ativo and id <> new.id;
    if ativos >= 3 then
      raise exception 'Já existem 3 modelos ativos para este toque. Desative um antes.'
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger modelos_email_limite
  before insert or update on public.modelos_email
  for each row execute function public.limite_modelos_ativos();

alter table public.emails
  add column modelo_id uuid references public.modelos_email (id) on delete set null,
  add column toque public.toque_email,
  -- na resposta: o e-mail nosso que ela respondeu
  add column responde_a uuid references public.emails (id) on delete set null;

create index emails_modelo on public.emails (modelo_id) where modelo_id is not null;
create index emails_responde_a on public.emails (responde_a) where responde_a is not null;

alter table public.modelos_email enable row level security;
create policy "logado le modelos" on public.modelos_email for select to authenticated using (true);
grant select on public.modelos_email to authenticated;
grant all on public.modelos_email to service_role;
