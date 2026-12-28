create schema if not exists hydra_guard;
revoke all on schema hydra_guard from public,anon,authenticated;
create table hydra_guard.locks(company uuid primary key references public.nexus_companies(id) on delete cascade, digest text not null);
create table hydra_guard.active(sid text primary key, uid uuid not null, company uuid not null references public.nexus_companies(id) on delete cascade);
create table hydra_guard.attempts(uid uuid,company uuid references public.nexus_companies(id) on delete cascade,n int not null default 0,until_at timestamptz,primary key(uid,company));
create function public.hydra_locations() returns jsonb language sql stable security definer set search_path='' as $$
select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'role',m.role,'locked',l.company is not null,'active',a.company is not null) order by c.name),'[]'::jsonb)
from public.nexus_members m join public.nexus_companies c on m.company_id=c.id left join hydra_guard.locks l on l.company=c.id left join hydra_guard.active a on a.company=c.id and a.uid=auth.uid() and a.sid=auth.jwt()->>'session_id' where m.user_id=auth.uid()
$$;
create function public.hydra_enter(p_id uuid,p_password text,p_new text default null) returns text language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s text:=auth.jwt()->>'session_id'; h text; r text; blocked timestamptz;
begin
 select role::text into r from public.nexus_members where company_id=p_id and user_id=u;
 if r is null or nullif(s,'') is null then return 'denied'; end if;
 if p_new is not null and (r not in ('owner','admin') or length(btrim(p_new))<8 or octet_length(p_new)>72) then return 'invalid'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
 select digest into h from hydra_guard.locks where company=p_id;
 if h is null and p_new is null then return 'setup'; end if;
 if h is not null then
  insert into hydra_guard.attempts(uid,company) values(u,p_id) on conflict do nothing;
  select until_at into blocked from hydra_guard.attempts where uid=u and company=p_id;
  if blocked>now() then return 'blocked'; end if;
  if p_password is null or octet_length(p_password)>72 or extensions.crypt(p_password,h) is distinct from h then
   update hydra_guard.attempts set n=(n+1)%5,until_at=case when n>=4 then now()+interval '5 minutes' end where uid=u and company=p_id returning until_at into blocked;
   return case when blocked is null then 'wrong' else 'blocked' end;
  end if;
 end if;
 delete from hydra_guard.attempts where uid=u and company=p_id;
 if p_new is not null then
  insert into hydra_guard.locks values(p_id,extensions.crypt(p_new,extensions.gen_salt('bf',11))) on conflict(company) do update set digest=excluded.digest;
  delete from hydra_guard.active where company=p_id;
 end if;
 insert into hydra_guard.active values(s,u,p_id) on conflict(sid) do update set uid=u,company=p_id;
 return 'ok';
end $$;
create function public.hydra_create_location(p_name text,p_password text) returns uuid language plpgsql security definer set search_path='' as $$
declare cid uuid;
begin
 cid:=public.nexus_create_company(p_name);
 if p_password is null or public.hydra_enter(cid,'',p_password)<>'ok' then raise exception 'Senha de empresa inválida.'; end if;
 return cid;
end $$;
do $$
declare fn regprocedure;
begin
 foreach fn in array array['public.hydra_enter(uuid,text,text)'::regprocedure,'public.hydra_locations()'::regprocedure,'public.hydra_create_location(text,text)'::regprocedure] loop
 execute format('revoke execute on function %s from public,anon',fn);
 execute format('grant execute on function %s to authenticated',fn);
 end loop;
end $$;