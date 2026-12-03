-- NEXUS: armazenamento de conferências XPERT (etapa preparatória)
-- Execute manualmente no SQL Editor após revisar. Não altera saldos nem tabelas existentes.
begin;
create table if not exists public.nexus_count_sessions (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.nexus_companies(id) on delete cascade,
 created_by uuid not null references auth.users(id),
 report_name text not null check (char_length(report_name) between 1 and 255),
 report_fingerprint text not null check (char_length(report_fingerprint) between 8 and 128),
 status text not null default 'draft' check (status in ('draft','closed')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(id, company_id),
 unique(company_id, report_fingerprint, created_by)
);
create table if not exists public.nexus_count_lines (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 session_id uuid not null,
 code text not null check (char_length(code) between 1 and 60),
 name text not null check (char_length(name) between 1 and 255),
 barcode text,
 expected_quantity numeric(16,3) not null check (expected_quantity >= 0),
 counted_quantity numeric(16,3) check (counted_quantity >= 0),
 updated_at timestamptz not null default now(),
 unique(session_id, code),
 foreign key (session_id, company_id) references public.nexus_count_sessions(id, company_id) on delete cascade
);
create index if not exists nexus_count_sessions_company_idx on public.nexus_count_sessions(company_id,created_at desc);
create index if not exists nexus_count_lines_company_session_idx on public.nexus_count_lines(company_id,session_id);
alter table public.nexus_count_sessions enable row level security;
alter table public.nexus_count_lines enable row level security;
-- Acesso limitado a membros autenticados da empresa, incluindo escrita.
-- EXISTS consulta nexus_members; suas políticas SELECT precisam permitir ver o próprio vínculo.
create policy nexus_count_sessions_select on public.nexus_count_sessions
 for select to authenticated using (
 exists(select 1 from public.nexus_members m where m.company_id=nexus_count_sessions.company_id and m.user_id=(select auth.uid()))
 );
create policy nexus_count_sessions_insert on public.nexus_count_sessions
 for insert to authenticated with check (
 created_by=(select auth.uid()) and exists(select 1 from public.nexus_members m where m.company_id=nexus_count_sessions.company_id and m.user_id=(select auth.uid()))
 );
create policy nexus_count_sessions_update on public.nexus_count_sessions
 for update to authenticated using (
 created_by=(select auth.uid()) and status='draft' and exists(select 1 from public.nexus_members m where m.company_id=nexus_count_sessions.company_id and m.user_id=(select auth.uid()))
 ) with check (
 created_by=(select auth.uid()) and exists(select 1 from public.nexus_members m where m.company_id=nexus_count_sessions.company_id and m.user_id=(select auth.uid()))
 );
create policy nexus_count_lines_select on public.nexus_count_lines
 for select to authenticated using (
 exists(select 1 from public.nexus_members m where m.company_id=nexus_count_lines.company_id and m.user_id=(select auth.uid()))
 );
create policy nexus_count_lines_insert on public.nexus_count_lines
 for insert to authenticated with check (
 exists(select 1 from public.nexus_count_sessions s where s.id=nexus_count_lines.session_id and s.company_id=nexus_count_lines.company_id and s.status='draft' and s.created_by=(select auth.uid()))
 );
create policy nexus_count_lines_update on public.nexus_count_lines
 for update to authenticated using (
 exists(select 1 from public.nexus_count_sessions s where s.id=nexus_count_lines.session_id and s.company_id=nexus_count_lines.company_id and s.status='draft' and s.created_by=(select auth.uid()))
 ) with check (
 exists(select 1 from public.nexus_count_sessions s where s.id=nexus_count_lines.session_id and s.company_id=nexus_count_lines.company_id and s.status='draft' and s.created_by=(select auth.uid()))
 );
commit;
