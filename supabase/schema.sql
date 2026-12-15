-- Agenda Comercial: banco de dados e regras de privacidade.
-- Rode este arquivo inteiro no Supabase: SQL Editor → New query → colar → Run.
-- Pode ser rodado de novo com segurança (apaga e recria as funções e regras, mas não as tabelas).

-- ========== Tabelas ==========
create table if not exists public.perfis (
  id uuid primary key references auth.users on delete cascade,
  tipo text not null default 'cliente' check (tipo in ('cliente','empresa')),
  nome text not null,
  email text not null,
  telefone text,
  cidade text,
  cpf text unique check (cpf is null or cpf ~ '^\d{3}\.\d{3}\.\d{3}-\d{2}$'),
  criado_em timestamptz not null default now()
);

create table if not exists public.agendas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique default upper(substr(md5(random()::text), 1, 6)),
  nome text not null check (length(nome) between 1 and 120),
  servico text not null default 'Atendimento',
  cor text not null default '#ff6b4a' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  inicio text not null default '09:00' check (inicio ~ '^\d\d:\d\d$'),
  fim text not null default '18:00' check (fim ~ '^\d\d:\d\d$'),
  dur int not null default 30 check (dur between 5 and 240),
  dias int[] not null default '{1,2,3,4,5}',
  criado_por uuid not null default auth.uid() references auth.users on delete cascade,
  criado_em timestamptz not null default now()
);

create table if not exists public.membros (
  agenda_id uuid not null references public.agendas on delete cascade,
  email text not null,
  user_id uuid references auth.users on delete cascade,
  papel text not null check (papel in ('dono','equipe','cliente')),
  status text not null default 'pendente' check (status in ('ativo','pendente')),
  criado_em timestamptz not null default now(),
  primary key (agenda_id, email)
);
create index if not exists membros_user on public.membros(user_id);
-- Convites de equipe por link (não dependem de e-mail confirmado).
alter table public.membros add column if not exists token text unique;
alter table public.membros add column if not exists para text;
-- Convites antigos (feitos por e-mail) viram convites por link.
update public.membros set para = coalesce(para, email),
  token = replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')
  where status = 'pendente' and token is null;
update public.membros set email = 'convite:' || token
  where status = 'pendente' and email not like 'convite:%';

create table if not exists public.horarios (
  id uuid primary key default gen_random_uuid(),
  agenda_id uuid not null references public.agendas on delete cascade,
  data date not null,
  hora text not null check (hora ~ '^\d\d:\d\d$'),
  cliente text not null check (length(cliente) between 1 and 160),
  contato text not null default '',
  obs text not null default '',
  por uuid default auth.uid() references auth.users on delete set null,
  cliente_id uuid references auth.users on delete set null,
  criado_em timestamptz not null default now(),
  unique (agenda_id, data, hora)
);

-- ========== Funções auxiliares ==========
create or replace function public.meu_email() returns text
language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

-- Papel ativo do usuário logado numa agenda (dono, equipe, cliente ou nulo).
create or replace function public.papel_em(a uuid) returns text
language sql stable security definer set search_path = public as $$
  select papel from membros where agenda_id = a and user_id = auth.uid() and status = 'ativo' limit 1
$$;

create or replace function public.e_equipe(a uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.papel_em(a) in ('dono','equipe'), false)
$$;

-- Pode ver o perfil p? (o próprio, ou de alguém que está numa agenda onde sou equipe)
create or replace function public.ve_perfil(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p = auth.uid() or exists (
    select 1 from membros m where m.user_id = p and public.e_equipe(m.agenda_id))
$$;

-- Cria o perfil quando alguém se cadastra (dados vêm do formulário de cadastro).
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare md jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into perfis (id, tipo, nome, email, telefone, cidade, cpf)
  values (new.id,
          case when md ->> 'tipo' = 'empresa' then 'empresa' else 'cliente' end,
          coalesce(nullif(md ->> 'nome', ''), split_part(new.email, '@', 1)),
          lower(new.email),
          nullif(md ->> 'telefone', ''), nullif(md ->> 'cidade', ''), nullif(md ->> 'cpf', ''));
  return new;
end $$;
drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.novo_usuario();

-- Quem cria a agenda vira dono.
create or replace function public.nova_agenda() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into membros (agenda_id, email, user_id, papel, status)
  values (new.id, public.meu_email(), auth.uid(), 'dono', 'ativo');
  return new;
end $$;
drop trigger if exists ao_criar_agenda on public.agendas;
create trigger ao_criar_agenda after insert on public.agendas
  for each row execute function public.nova_agenda();

-- Convites e entrada por código.
-- O dono cria o convite com um token secreto e manda o link (WhatsApp, e-mail...).
-- Quem abrir o link logado vira membro. Assim o e-mail não precisa ser confirmado.
drop policy if exists agendas_ver on public.agendas;
drop policy if exists membros_ver on public.membros;
drop function if exists public.aceitar_convite(uuid);
drop function if exists public.recusar_convite(uuid);
drop function if exists public.convidado(uuid);

create or replace function public.ver_convite(t text)
returns table (agenda_id uuid, nome text, servico text, papel text)
language sql stable security definer set search_path = public as $$
  select a.id, a.nome, a.servico, m.papel from membros m join agendas a on a.id = m.agenda_id
  where m.token = t and m.status = 'pendente' and auth.uid() is not null
$$;

create or replace function public.aceitar_convite(t text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c membros%rowtype; atual text;
begin
  if auth.uid() is null then raise exception 'login necessário'; end if;
  select * into c from membros where token = t and status = 'pendente';
  if c.agenda_id is null then raise exception 'Convite inválido ou já usado.'; end if;
  select papel into atual from membros where agenda_id = c.agenda_id and user_id = auth.uid();
  if atual in ('dono','equipe') then
    delete from membros where agenda_id = c.agenda_id and token = t;
    return c.agenda_id;
  end if;
  delete from membros where agenda_id = c.agenda_id and (user_id = auth.uid() or email = public.meu_email());
  update membros set status = 'ativo', user_id = auth.uid(), email = public.meu_email(), token = null
    where agenda_id = c.agenda_id and token = t;
  return c.agenda_id;
end $$;

create or replace function public.entrar_agenda(c text) returns uuid
language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  if auth.uid() is null then raise exception 'login necessário'; end if;
  select id into a from agendas where codigo = upper(trim(c));
  if a is null then return null; end if;
  insert into membros (agenda_id, email, user_id, papel, status)
  values (a, public.meu_email(), auth.uid(), 'cliente', 'ativo')
  on conflict (agenda_id, email) do update set status = 'ativo', user_id = auth.uid()
    where membros.user_id = auth.uid();
  return a;
end $$;

-- Horários ocupados (só data e hora, sem nomes) para quem é membro da agenda.
create or replace function public.ocupados(a uuid, de date, ate date)
returns table (data date, hora text)
language sql stable security definer set search_path = public as $$
  select h.data, h.hora from horarios h
  where h.agenda_id = a and h.data between de and ate and public.papel_em(a) is not null
$$;

-- ========== Regras de acesso (RLS) ==========
alter table public.perfis enable row level security;
alter table public.agendas enable row level security;
alter table public.membros enable row level security;
alter table public.horarios enable row level security;

drop policy if exists perfis_ver on public.perfis;
create policy perfis_ver on public.perfis for select to authenticated using (public.ve_perfil(id));
drop policy if exists perfis_editar on public.perfis;
create policy perfis_editar on public.perfis for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists agendas_ver on public.agendas;
create policy agendas_ver on public.agendas for select to authenticated
  using (public.papel_em(id) is not null);
drop policy if exists agendas_criar on public.agendas;
create policy agendas_criar on public.agendas for insert to authenticated
  with check (criado_por = auth.uid()
    and exists (select 1 from public.perfis where id = auth.uid() and tipo = 'empresa'));
drop policy if exists agendas_editar on public.agendas;
create policy agendas_editar on public.agendas for update to authenticated
  using (public.papel_em(id) = 'dono') with check (public.papel_em(id) = 'dono');
drop policy if exists agendas_excluir on public.agendas;
create policy agendas_excluir on public.agendas for delete to authenticated
  using (public.papel_em(id) = 'dono');

drop policy if exists membros_ver on public.membros;
create policy membros_ver on public.membros for select to authenticated
  using (user_id = auth.uid() or public.e_equipe(agenda_id));
drop policy if exists membros_convidar on public.membros;
create policy membros_convidar on public.membros for insert to authenticated
  with check (public.papel_em(agenda_id) = 'dono' and papel in ('dono','equipe') and status = 'pendente' and user_id is null
    and length(token) >= 32 and email = 'convite:' || token);
drop policy if exists membros_remover on public.membros;
create policy membros_remover on public.membros for delete to authenticated
  using (public.papel_em(agenda_id) = 'dono' and user_id is distinct from auth.uid());

drop policy if exists horarios_ver on public.horarios;
create policy horarios_ver on public.horarios for select to authenticated
  using (public.e_equipe(agenda_id) or (cliente_id = auth.uid() and public.papel_em(agenda_id) = 'cliente'));
drop policy if exists horarios_marcar on public.horarios;
create policy horarios_marcar on public.horarios for insert to authenticated
  with check (por = auth.uid() and (public.e_equipe(agenda_id)
    or (public.papel_em(agenda_id) = 'cliente' and cliente_id = auth.uid())));
drop policy if exists horarios_editar on public.horarios;
create policy horarios_editar on public.horarios for update to authenticated
  using (public.e_equipe(agenda_id) or (cliente_id = auth.uid() and public.papel_em(agenda_id) = 'cliente'))
  with check (public.e_equipe(agenda_id) or (cliente_id = auth.uid() and public.papel_em(agenda_id) = 'cliente'));
drop policy if exists horarios_cancelar on public.horarios;
create policy horarios_cancelar on public.horarios for delete to authenticated
  using (public.e_equipe(agenda_id) or (cliente_id = auth.uid() and public.papel_em(agenda_id) = 'cliente'));

-- ========== Permissões ==========
revoke all on public.perfis, public.agendas, public.membros, public.horarios from anon;
grant select on public.perfis to authenticated;
grant update (nome, telefone, cidade) on public.perfis to authenticated;
grant select, insert, update, delete on public.agendas, public.membros, public.horarios to authenticated;
revoke execute on function public.aceitar_convite(text), public.ver_convite(text),
  public.entrar_agenda(text), public.ocupados(uuid, date, date) from public, anon;
grant execute on function public.aceitar_convite(text), public.ver_convite(text),
  public.entrar_agenda(text), public.ocupados(uuid, date, date) to authenticated;
