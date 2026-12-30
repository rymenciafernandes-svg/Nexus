create table hydra_guard.control(
 company uuid primary key references public.nexus_companies on delete cascade,
 paused boolean not null default false,cap int check(cap>0),modules jsonb not null default '{}');
create table hydra_guard.notices(
 id uuid primary key default gen_random_uuid(),company uuid references public.nexus_companies on delete cascade,
 message text not null check(length(message) between 1 and 600),starts timestamptz not null,ends timestamptz not null check(ends>starts));
create table hydra_guard.events(
 happened timestamptz default clock_timestamp(),company uuid,actor uuid,action text,detail jsonb);
create index on hydra_guard.events(company,happened desc);
revoke all on hydra_guard.control,hydra_guard.notices,hydra_guard.events from public,authenticated,anon;
create function public.hydra_runtime(c uuid) returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('state','ok','modules',coalesce((select modules from hydra_guard.control where company=c),'{}'),
'notices',(select jsonb_agg(message order by starts desc) from hydra_guard.notices where company=c and now()>=starts and now()<ends ))
where exists(select from public.nexus_members where company_id=c and user_id=auth.uid())
$$;
create function public.hydra_incident(c uuid,m text,k text) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.nexus_is_member(c) and m ~ '^[a-z0-9_-]{1,64}$' and k in ('Interface','Importação','Rede','Operação') and not exists(select from hydra_guard.events where company=c and actor=auth.uid() and action='Erro' and happened>now()-interval '30 seconds') then
 insert into hydra_guard.events(company,actor,action,detail) values(c,auth.uid(),'Erro',jsonb_build_object('module',m,'kind',k));end if;
end $$;
create function public.hydra_console(c uuid,op text default 'read',p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare target uuid; n int; k text:=p->>'module'; status text:=p->>'mode';who uuid:=auth.uid(); rec jsonb;
begin
 if who is distinct from 'eedc70ea-06bb-43b0-89b2-982d67762568'::uuid or not exists(select from public.nexus_members where company_id=c and user_id=who and role='owner') then raise exception 'Acesso negado';end if;
 if op<>'read' then
 if auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'Confirme o segundo fator';end if;
 perform 1 from public.nexus_companies where id=c for update;
 insert into hydra_guard.control(company) values(c) on conflict do nothing;
 if op='company' then
 n:=null;
 if length(trim(p->>'name')) not between 2 and 120 or n<(select count(*) from public.nexus_members where company_id=c) then raise exception 'Confira o nome e o limite de usuários';end if;
 update public.nexus_companies set name=trim(p->>'name') where id=c;


 elsif op='module' then
 if k is null or k !~ '^[a-z0-9_-]{1,64}$' or k in ('home','developer','settings','schedules-folder') or status is null or status not in ('on','off','maintenance','preview') then raise exception 'Opção inválida';end if;
 update hydra_guard.control set modules=modules||jsonb_build_object(k,status) where company=c;
 elsif op='publish' then insert into hydra_guard.notices(company,message,starts,ends) values(c,trim(p->>'message'),coalesce((p->>'starts')::timestamptz,now()),(p->>'ends')::timestamptz);
 elsif op='cancel' then delete from hydra_guard.notices where id=(p->>'id')::uuid and company=c;
 else raise exception 'Ação inválida';end if;
 insert into hydra_guard.events(company,actor,action,detail) values(c,who,op,p-'message');
 end if;
 select jsonb_build_object('name',a.name,'paused',coalesce(f.paused,false),'cap',f.cap,'modules',coalesce(f.modules,'{}'),
 'members',(select jsonb_agg(jsonb_build_object('uid',u.id,'email',u.email,'role',m.role,'blocked',false) order by u.email) from public.nexus_members m join auth.users u on u.id=m.user_id  where m.company_id=c),
 'notices',(select jsonb_agg(to_jsonb(x) order by starts) from hydra_guard.notices x where company=c and ends>now()),
 'events',(select jsonb_agg(to_jsonb(e) order by happened desc) from (select happened,action,detail,actor from hydra_guard.events where company=c order by happened desc limit 100)e),
 'failures',(select jsonb_agg(to_jsonb(b)) from (select j.jobname,r.start_time from cron.job j join cron.job_run_details r using(jobid) where r.status='failed' and (j.jobname like 'hydra-%' or j.jobname like 'nexus-%') order by r.start_time desc limit 20)b))
 into rec from public.nexus_companies a left join hydra_guard.control f on f.company=a.id where a.id=c;
 return rec;
end $$;
revoke all on function public.hydra_console(uuid,text,jsonb),public.hydra_runtime(uuid),public.hydra_incident(uuid,text,text) from public,anon;
grant execute on function public.hydra_console(uuid,text,jsonb),public.hydra_runtime(uuid),public.hydra_incident(uuid,text,text) to authenticated;

create or replace function public.hydra_console(c uuid,op text default 'read',p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare target uuid; n int; k text:=p->>'module'; status text:=p->>'mode';who uuid:=auth.uid(); rec jsonb;
begin
 if who is distinct from 'eedc70ea-06bb-43b0-89b2-982d67762568'::uuid or not exists(select from public.nexus_members where company_id=c and user_id=who and role='owner') then raise exception 'Acesso negado';end if;
 if op<>'read' then
 if auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'Confirme o segundo fator';end if;
 perform 1 from public.nexus_companies where id=c for update;
 insert into hydra_guard.control(company) values(c) on conflict do nothing;
 if op='company' then
 n:=null;
 if length(trim(p->>'name')) not between 2 and 120 or n<(select count(*) from public.nexus_members where company_id=c) then raise exception 'Confira o nome e o limite de usuários';end if;
 update public.nexus_companies set name=trim(p->>'name') where id=c;


 elsif op='module' then
 if k is null or k !~ '^[a-z0-9_-]{1,64}$' or k in ('home','developer','settings','schedules-folder') or status is null or status not in ('on','off','maintenance','preview') then raise exception 'Opção inválida';end if;
 update hydra_guard.control set modules=modules||jsonb_build_object(k,status) where company=c;
 elsif op='publish' then insert into hydra_guard.notices(company,message,starts,ends) values(c,trim(p->>'message'),coalesce((p->>'starts')::timestamptz,now()),(p->>'ends')::timestamptz);
 elsif op='cancel' then delete from hydra_guard.notices where id=(p->>'id')::uuid and company=c;
 else raise exception 'Ação inválida';end if;
 insert into hydra_guard.events(company,actor,action,detail) values(c,who,op,p-'message');
 end if;
 select jsonb_build_object('name',a.name,'paused',coalesce(f.paused,false),'cap',f.cap,'modules',coalesce(f.modules,'{}'),
 'members',(select jsonb_agg(jsonb_build_object('uid',u.id,'email',u.email,'role',m.role,'blocked',false) order by u.email) from public.nexus_members m join auth.users u on u.id=m.user_id  where m.company_id=c),
 'notices',(select jsonb_agg(to_jsonb(x) order by starts) from hydra_guard.notices x where company=c and ends>now()),
 'events',(select jsonb_agg(to_jsonb(e) order by happened desc) from (select happened,action,detail,actor from hydra_guard.events where company=c order by happened desc limit 100)e),
 'access',(select jsonb_agg(to_jsonb(h) order by created_at desc) from (select u.email,s.created_at from auth.sessions s join auth.users u on u.id=s.user_id join public.nexus_members m on m.user_id=u.id and m.company_id=c order by s.created_at desc limit 50)h),
 'failures',(select jsonb_agg(to_jsonb(b)) from (select j.jobname,r.start_time from cron.job j join cron.job_run_details r using(jobid) where r.status='failed' and (j.jobname like 'hydra-%' or j.jobname like 'nexus-%') order by r.start_time desc limit 20)b))
 into rec from public.nexus_companies a left join hydra_guard.control f on f.company=a.id where a.id=c;
 return rec;
end $$;
