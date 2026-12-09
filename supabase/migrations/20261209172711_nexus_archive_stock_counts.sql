-- Archived counts keep their lines and release the fingerprint for a new count.
alter table public.nexus_count_sessions
  drop constraint nexus_count_sessions_status_check,
  add constraint nexus_count_sessions_status_check check (status in ('draft','closed','archived')),
  drop constraint nexus_count_sessions_company_id_report_fingerprint_created__key;

create unique index nexus_count_sessions_current_fingerprint
  on public.nexus_count_sessions(company_id,report_fingerprint,created_by)
  where status <> 'archived';
