create function public.hydra_developer_overview() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is distinct from 'eedc70ea-06bb-43b0-89b2-982d67762568'::uuid then return null; end if;
 return (with owned as (
 select c.id,c.name,c.created_at from public.nexus_companies c join public.nexus_members m on m.company_id=c.id where m.user_id=auth.uid() and m.role='owner'
 ), members as (
 select u.id,u.email,u.last_sign_in_at,string_agg(o.name,' · ' order by o.name) companies
 from auth.users u join public.nexus_members m on m.user_id=u.id join owned o on o.id=m.company_id group by u.id
 )
 select jsonb_build_object('checked',now(),'size',pg_size_pretty(pg_database_size(current_database())),
 'companies',(select jsonb_agg(jsonb_build_object('name',o.name,'created',o.created_at,'members',(select count(*) from public.nexus_members m where m.company_id=o.id)) order by o.name) from owned o),
 'users',(select jsonb_agg(jsonb_build_object('email',email,'last',last_sign_in_at,'companies',companies) order by last_sign_in_at desc nulls last) from members),
 'jobs',(select jsonb_agg(jsonb_build_object('name',j.jobname,'active',j.active,'status',r.status,'last',r.start_time) order by j.jobname) from cron.job j left join lateral (select status,start_time from cron.job_run_details where jobid=j.jobid order by runid desc limit 1) r on true where j.jobname like 'hydra-%' or j.jobname like 'nexus-%')));
end $$;
revoke all on function public.hydra_developer_overview() from public,anon;
grant execute on function public.hydra_developer_overview() to authenticated;