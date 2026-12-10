begin;

create table public.nexus_work_schedules (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.nexus_companies(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  title text not null check (char_length(btrim(title)) between 2 and 120),
  start_date date not null,
  end_date date not null,
  schedule_data jsonb not null default '{"employees":[],"months":[]}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (start_date <= end_date),
  check (
    jsonb_typeof(schedule_data) = 'object'
    and jsonb_typeof(schedule_data->'employees') = 'array'
    and jsonb_typeof(schedule_data->'months') = 'array'
  ),
  unique (id, company_id)
);

create index nexus_work_schedules_company_dates_idx
  on public.nexus_work_schedules(company_id, start_date desc, end_date desc);

alter table public.nexus_work_schedules enable row level security;
revoke all on public.nexus_work_schedules from anon, public;
grant select, insert, update on public.nexus_work_schedules to authenticated;

create policy nexus_work_schedules_select
  on public.nexus_work_schedules
  for select to authenticated
  using (
    exists (
      select 1 from public.nexus_members m
      where m.company_id = nexus_work_schedules.company_id
        and m.user_id = (select auth.uid())
    )
  );

create policy nexus_work_schedules_insert
  on public.nexus_work_schedules
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.nexus_members m
      where m.company_id = nexus_work_schedules.company_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'admin')
    )
  );

create policy nexus_work_schedules_update
  on public.nexus_work_schedules
  for update to authenticated
  using (
    exists (
      select 1 from public.nexus_members m
      where m.company_id = nexus_work_schedules.company_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'admin')
    )
  )
  with check (
    exists (
      select 1 from public.nexus_members m
      where m.company_id = nexus_work_schedules.company_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'admin')
    )
  );

commit;
