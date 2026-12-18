create table public.nexus_quality_forms(
id uuid primary key default gen_random_uuid(),company_id uuid not null references public.nexus_companies(id),
author uuid not null default auth.uid(), created_at timestamptz not null default now(),
payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<500000));
create index nexus_quality_timeline on public.nexus_quality_forms(company_id,created_at desc);
alter table public.nexus_quality_forms enable row level security;
revoke all on public.nexus_quality_forms from anon,authenticated;
grant select,insert on public.nexus_quality_forms to authenticated;
create policy quality_view on public.nexus_quality_forms for select to authenticated using(public.nexus_is_member(company_id));
create policy quality_save on public.nexus_quality_forms for insert to authenticated with check(author=auth.uid() and public.nexus_is_member(company_id));
create table public.nexus_quality_defaults(company_id uuid primary key references public.nexus_companies(id), config jsonb not null);
alter table public.nexus_quality_defaults enable row level security;
revoke all on public.nexus_quality_defaults from anon,authenticated;
grant select on public.nexus_quality_defaults to authenticated;
create policy quality_defaults_read on public.nexus_quality_defaults for select to authenticated using(public.nexus_is_member(company_id));