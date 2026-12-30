create table public.hydra_current_view(
 uid uuid primary key references auth.users(id) on delete cascade,
 company uuid not null references public.nexus_companies(id) on delete cascade,
 module text not null, engaged boolean not null, seen timestamptz not null
);
alter table public.hydra_current_view enable row level security;
revoke all on public.hydra_current_view from public, anon, authenticated;
create function public.hydra_signal(p_company uuid,p_module text,p_engaged boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select from public.nexus_members where company_id=p_company and user_id=auth.uid()) or p_module !~ '^[a-z0-9_-]{1,64}$' then return;end if;
 insert into public.hydra_current_view values(auth.uid(),p_company,p_module,p_engaged,clock_timestamp())
 on conflict(uid) do update set company=excluded.company,module=excluded.module,engaged=excluded.engaged,seen=excluded.seen;
end $$;
create function public.hydra_live() returns jsonb language sql stable security definer set search_path='' as $$
 select case when auth.uid()='eedc70ea-06bb-43b0-89b2-982d67762568'::uuid then
 coalesce((select jsonb_agg(jsonb_build_object('email',u.email,'company',c.name,'module',v.module,'seen',v.seen,'engaged',v.engaged) order by u.email)
 from public.hydra_current_view v join auth.users u on u.id=v.uid join public.nexus_companies c on c.id=v.company
 where v.seen>now()-interval '45 seconds'
 and exists(select from public.nexus_members where company_id=v.company and user_id=auth.uid() and role='owner')
 and exists(select from public.nexus_members where company_id=v.company and user_id=v.uid)),'[]'::jsonb) end
$$;
revoke all on function public.hydra_signal(uuid,text,boolean),public.hydra_live() from public,anon;
grant execute on function public.hydra_signal(uuid,text,boolean),public.hydra_live() to authenticated;
select cron.schedule('hydra-presence-cleanup','*/5 * * * *',$job$delete from public.hydra_current_view where seen<now()-interval '45 seconds'$job$);