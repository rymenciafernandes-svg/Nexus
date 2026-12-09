-- Run inside a transaction and roll it back. Uses temporary identities.
do $test$
declare u uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); f uuid:=gen_random_uuid(); out jsonb; pin text:=lpad((floor(random()*10000)::integer)::text,4,'0');
 nodes jsonb:='[{"id":"start","kind":"start","next":"cond"},{"id":"cond","kind":"stock","value":"10","yes":"act"},{"id":"act","kind":"document","text":"Teste"}]'; req uuid:=gen_random_uuid();
begin
 insert into auth.users(id) values(u); insert into auth.sessions(id,user_id) values(s,u);
 insert into public.nexus_companies(id,name,created_by) values(c,'Teste transacional',u);
 insert into public.nexus_members(company_id,user_id,role) values(c,u,'owner') on conflict do nothing;
 insert into nexus_space.config values(true,extensions.crypt(pin,extensions.gen_salt('bf'))) on conflict(singleton) do update set pin_hash=excluded.pin_hash;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'session_id',s,'role','authenticated')::text,true);
 if has_function_privilege('anon','public.nexus_workspace(uuid,text,jsonb)','execute') or has_table_privilege('authenticated','public.nexus_office_files','select') then raise exception 'Permissão direta indevida';end if;
 begin perform public.nexus_workspace(c,'files');raise exception 'Acesso indevido';exception when insufficient_privilege then null;end;
 perform public.nexus_workspace(c,'unlock',jsonb_build_object('pin',pin));
 begin perform public.nexus_workspace(gen_random_uuid(),'files');raise exception 'Empresa indevida';exception when insufficient_privilege then null;end;
 out:=public.nexus_workspace(c,'save_file',jsonb_build_object('revision',0,'file',jsonb_build_object('id',f,'type','notes','name','Teste')));
 if out->>'revision' is distinct from '1' then raise exception 'Falha na criação';end if;
 out:=public.nexus_workspace(c,'save_file',jsonb_build_object('revision',0,'file',jsonb_build_object('id',f,'type','notes','name','Conflito')));
 if out->>'conflict' is distinct from 'true' then raise exception 'Conflito perdido';end if;
 out:=public.nexus_workspace(c,'save_flow',jsonb_build_object('nodes',nodes,'name','Teste','id',f,'revision',0));
 out:=public.nexus_workspace(c,'simulate',jsonb_build_object('nodes',nodes,'name','Teste','sample','{"stock":1}'::jsonb,'request',req));
 if out->>'status' is distinct from 'ok' or jsonb_array_length(out->'steps')<>3 then raise exception 'Ramificação inválida';end if;
 perform public.nexus_workspace(c,'simulate',jsonb_build_object('nodes',nodes,'name','Teste','sample','{"stock":1}'::jsonb,'request',req));
 if (select count(*) from nexus_space.runs where owner_id=u)<>1 then raise exception 'Execução duplicada';end if;
 perform public.nexus_workspace(c,'schedule',jsonb_build_object('id',f,'revision',1,'schedule','{"mode":"interval","minutes":1}'::jsonb));
 update nexus_space.flows set next_run=now()-interval '1 minute' where id=f;
 perform nexus_space.tick();
 if not exists(select from nexus_space.runs where owner_id=u and source='scheduler' and status='ok') then raise exception 'Falha no agendamento';end if;
 out:=public.nexus_workspace(c,'add_connection',jsonb_build_object('name','Fixture','provider','discord','secret','https://discord.com/api/webhooks/123456789/fixture_test_token'));
 if out->>'id' is null or (public.nexus_workspace(c,'connections')->0) ? 'secret' then raise exception 'Credencial de conexão exposta';end if;
 perform public.nexus_workspace(c,'remove_connection',out);
 perform public.nexus_workspace(c,'flows');
 perform public.nexus_workspace(c,'files');
 perform public.nexus_workspace(c,'runs');
 perform public.nexus_workspace(c,'reminders');
 perform public.nexus_workspace(c,'lock');
 if public.nexus_workspace(c,'status')->>'unlocked' is distinct from 'false' then raise exception 'Bloqueio falhou';end if;
end $test$;
