-- Garden: tabelas iniciais do CRM de prospecção.
--
-- Um único cliente (a própria MIDIE), então não há coluna de empresa.
-- Quem mexe pela tela é usuário logado (RLS libera tudo para `authenticated`).
-- Agentes de IA entram pela API do próprio Garden, que usa a chave de serviço
-- e confere a chave de cada agente na tabela `agentes`.

-- ── Normalização (regra de não duplicar) ──────────────────────────────────
-- Mesmas regras de src/lib/domain/duplicados.ts. `translate` no lugar de
-- `unaccent` porque coluna gerada só aceita função imutável.

create function public.normalizar_texto(t text) returns text
language sql immutable parallel safe as $$
  select nullif(
    trim(regexp_replace(
      translate(lower(coalesce(t, '')),
        'áàâãäéèêëíìîïóòôõöúùûüçñ',
        'aaaaaeeeeiiiiooooouuuucn'),
      '[^a-z0-9]+', ' ', 'g')),
    '')
$$;

create function public.normalizar_dominio(url text) returns text
language sql immutable parallel safe as $$
  select nullif(
    regexp_replace(
      regexp_replace(
        regexp_replace(lower(trim(coalesce(url, ''))), '^[a-z]+://', ''),
        '[/?#:].*$', ''),
      '^www\.', ''),
    '')
$$;

-- ── Etapas ────────────────────────────────────────────────────────────────
create type public.etapa as enum (
  'lista',
  'email_1',
  'whatsapp_1',
  'ligacao',
  'email_2',
  'whatsapp_2',
  'reuniao_marcada',
  'diagnostico_feito',
  'proposta_enviada',
  'negociacao',
  'fechado',
  'descartado'
);

-- ── Funis ─────────────────────────────────────────────────────────────────
create table public.funis (
  chave text primary key,
  nome text not null,
  criado_em timestamptz not null default now()
);

insert into public.funis (chave, nome) values ('prospeccao', 'Prospecção ativa');

-- ── Leads ─────────────────────────────────────────────────────────────────
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  rede text not null check (length(trim(rede)) > 0),
  segmento text,
  cidade text,
  uf text check (uf is null or uf ~ '^[A-Z]{2}$'),
  unidades integer check (unidades is null or unidades >= 0),
  investimento_franqueado text,
  anuncia_franquia boolean not null default false,
  link_anuncio text,
  site text,
  pagina_franquia text,
  whatsapp text,
  email_expansao text,
  decisor text,
  cargo text,
  nota integer check (nota is null or nota between 0 and 100),
  motivo_nota text,
  fonte text,
  funil text not null default 'prospeccao' references public.funis (chave),
  etapa public.etapa not null default 'lista',
  etapa_desde timestamptz not null default now(),
  -- quem fez a última mudança de etapa; o gatilho copia para o histórico.
  -- null quer dizer regra automática.
  etapa_alterada_por text,
  motivo_descarte text,
  voltar_em timestamptz,
  criado_por text not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  proximo_passo text,
  proximo_passo_em timestamptz,
  nao_contatar boolean not null default false,
  nao_contatar_em timestamptz,
  dominio_normalizado text generated always as (public.normalizar_dominio(site)) stored,
  rede_normalizada text generated always as (public.normalizar_texto(rede)) stored
);

-- Não duplicar: mesmo domínio do site OU mesmo nome de rede é o mesmo lead.
-- O índice único segura até duas gravações ao mesmo tempo (a API ainda
-- confere antes, para devolver o lead existente com `duplicado: true`).
create unique index leads_dominio_unico on public.leads (dominio_normalizado)
  where dominio_normalizado is not null;
create unique index leads_rede_unica on public.leads (rede_normalizada);

create index leads_funil_etapa on public.leads (funil, etapa, etapa_desde);

-- LGPD: lead "não contatar" nunca volta para a Lista nem para a cadência.
-- A tela e a API já conferem (validarMudanca); o banco confere de novo.
alter table public.leads add constraint leads_nao_contatar_fora_da_abordagem check (
  not nao_contatar
  or etapa not in ('lista', 'email_1', 'whatsapp_1', 'ligacao', 'email_2', 'whatsapp_2')
);

-- ── Histórico de etapas ───────────────────────────────────────────────────
create table public.lead_etapas_historico (
  id bigint generated always as identity primary key,
  lead_id uuid not null references public.leads (id) on delete cascade,
  de public.etapa,
  para public.etapa not null,
  por text,
  motivo text,
  em timestamptz not null default now()
);

create index lead_etapas_historico_lead on public.lead_etapas_historico (lead_id, em desc);

-- Gravado por gatilho: nenhuma mudança de etapa escapa do histórico, venha
-- da tela, da API ou de um agente.
create function public.registrar_mudanca_etapa() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into lead_etapas_historico (lead_id, de, para, por, em)
    values (new.id, null, new.etapa, coalesce(new.etapa_alterada_por, new.criado_por), new.etapa_desde);
  elsif new.etapa is distinct from old.etapa then
    insert into lead_etapas_historico (lead_id, de, para, por, motivo)
    values (new.id, old.etapa, new.etapa, new.etapa_alterada_por,
            case when new.etapa = 'descartado' then new.motivo_descarte end);
  end if;
  return new;
end;
$$;

create trigger leads_historico_etapa
  after insert or update of etapa on public.leads
  for each row execute function public.registrar_mudanca_etapa();

-- Data de entrada na etapa e de atualização sempre certas, mesmo que quem
-- grava esqueça de mandar.
create function public.leads_antes_de_gravar() returns trigger
language plpgsql as $$
begin
  new.atualizado_em := now();
  if tg_op = 'UPDATE' and new.etapa is distinct from old.etapa then
    new.etapa_desde := now();
  end if;
  return new;
end;
$$;

create trigger leads_antes_de_gravar
  before insert or update on public.leads
  for each row execute function public.leads_antes_de_gravar();

-- ── Atividades ────────────────────────────────────────────────────────────
create type public.tipo_atividade as enum (
  'email_enviado',
  'email_recebido',
  'whatsapp_enviado',
  'whatsapp_recebido',
  'ligacao',
  'nota',
  'automatico'
);

create table public.atividades (
  id bigint generated always as identity primary key,
  lead_id uuid not null references public.leads (id) on delete cascade,
  tipo public.tipo_atividade not null,
  texto text,
  por text not null,
  -- regra que disparou, quando a atividade foi automática
  regra text,
  em timestamptz not null default now()
);

create index atividades_lead on public.atividades (lead_id, em desc);

-- ── Agentes (uma chave por agente) ────────────────────────────────────────
-- A chave em si nunca é guardada: só o hash SHA-256. Ela aparece uma vez,
-- na hora de criar, e pode ser revogada sem afetar os outros agentes.
create table public.agentes (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  chave_hash text not null unique,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  ultimo_uso_em timestamptz
);

-- ── Segurança (RLS) ───────────────────────────────────────────────────────
alter table public.funis enable row level security;
alter table public.leads enable row level security;
alter table public.lead_etapas_historico enable row level security;
alter table public.atividades enable row level security;
alter table public.agentes enable row level security;

create policy "logado le funis" on public.funis for select to authenticated using (true);
create policy "logado mexe em leads" on public.leads for all to authenticated using (true) with check (true);
create policy "logado le historico" on public.lead_etapas_historico for select to authenticated using (true);
create policy "logado le atividades" on public.atividades for select to authenticated using (true);
create policy "logado cria atividades" on public.atividades for insert to authenticated with check (true);
-- `agentes` sem política: só a chave de serviço (servidor) lê e grava.

-- ── Tempo real ────────────────────────────────────────────────────────────
alter publication supabase_realtime add table public.leads;
