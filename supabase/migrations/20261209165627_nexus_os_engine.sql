-- The workspace PIN is provisioned separately as a salted bcrypt hash.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
revoke all on schema net, cron from public, anon, authenticated;
revoke all on all tables in schema net, cron from public, anon, authenticated;
revoke execute on all functions in schema net, cron from public, anon, authenticated;

create schema nexus_space;
revoke all on schema nexus_space from public, anon, authenticated;
alter default privileges in schema nexus_space revoke execute on functions from public;

create table nexus_space.config (
  singleton boolean primary key default true check (singleton),
  pin_hash text not null
);
create table nexus_space.attempts (
  owner_id uuid primary key references auth.users on delete cascade,
  failures int not null default 0, blocked_until timestamptz
);
create table nexus_space.access (
  company_id uuid not null, owner_id uuid not null,
  session_id uuid not null references auth.sessions(id) on delete cascade,
  expires timestamptz not null, primary key(company_id,owner_id,session_id),
  foreign key(company_id,owner_id) references public.nexus_members(company_id,user_id) on delete cascade
);
create table nexus_space.local_keys (
  company_id uuid not null, owner_id uuid not null,
  material text not null default encode(extensions.gen_random_bytes(32),'hex'),
  primary key(company_id,owner_id),
  foreign key(company_id,owner_id) references public.nexus_members(company_id,user_id) on delete cascade
);

create table if not exists public.nexus_office_files (
  company_id uuid not null references public.nexus_companies on delete cascade,
  user_id uuid not null references auth.users on delete cascade, id uuid not null,
  payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text)<500000),
  updated_at timestamptz not null default now(), primary key (company_id,user_id,id)
);
alter table public.nexus_office_files enable row level security;
alter table public.nexus_office_files add column revision integer not null default 1,
  add column deleted boolean not null default false;
revoke all on public.nexus_office_files from public, anon, authenticated;
drop policy if exists office_select on public.nexus_office_files;
drop policy if exists office_update on public.nexus_office_files;
drop policy if exists office_delete on public.nexus_office_files;
drop policy if exists office_insert on public.nexus_office_files;
create policy office_server on public.nexus_office_files to service_role using (true) with check (true);

create table nexus_space.reminders (
  company_id uuid not null, owner_id uuid not null, file_id uuid not null,
  due_at timestamptz not null, dismissed boolean not null default false,
  primary key(company_id,owner_id,file_id),
  foreign key(company_id,owner_id,file_id) references public.nexus_office_files(company_id,user_id,id) on delete cascade
);
create table nexus_space.flows (
  id uuid primary key default gen_random_uuid(), company_id uuid not null, owner_id uuid not null,
  name text not null, nodes jsonb not null, revision integer not null default 1,
  schedule jsonb, next_run timestamptz, updated_at timestamptz not null default now(),
  foreign key(company_id,owner_id) references public.nexus_members(company_id,user_id) on delete cascade
);
create index flows_owner on nexus_space.flows(company_id,owner_id);
create index flows_due on nexus_space.flows(next_run) where next_run is not null;
create table nexus_space.connections (
  id uuid primary key default gen_random_uuid(), company_id uuid not null, owner_id uuid not null,
  name text not null, provider text not null check (provider in ('slack','discord','email')),
  secret_id uuid not null unique, sender text, recipient text,
  foreign key(company_id,owner_id) references public.nexus_members(company_id,user_id) on delete cascade
);
create index connections_owner on nexus_space.connections(company_id,owner_id);
create function nexus_space.remove_secret() returns trigger language plpgsql security definer set search_path='' as $$
begin delete from vault.secrets where id=old.secret_id; return old; end $$;
create trigger delete_secret after delete on nexus_space.connections for each row execute function nexus_space.remove_secret();

create table nexus_space.runs (
  id uuid primary key default gen_random_uuid(), company_id uuid not null, owner_id uuid not null,
  flow_id uuid, name text not null, source text not null, request_key text not null,
  status text not null default 'running', started timestamptz not null default clock_timestamp(),
  finished timestamptz, steps jsonb not null default '[]', unique(company_id,owner_id,request_key),
  foreign key(company_id,owner_id) references public.nexus_members(company_id,user_id) on delete cascade
);
create index runs_monitor on nexus_space.runs(company_id,owner_id,started desc,id);
create table nexus_space.deliveries (
  id uuid primary key default gen_random_uuid(), run_id uuid not null references nexus_space.runs on delete cascade,
  connection_id uuid references nexus_space.connections on delete set null, message text not null,
  state text not null default 'queued', request_id bigint, sent_at timestamptz, http_status integer
);
create index deliveries_run on nexus_space.deliveries(run_id);
create index deliveries_pending on nexus_space.deliveries(state) where state in ('queued','sent');

-- Static graph, one trigger, explicit branches and only bounded forward progress.
create function nexus_space.check_graph(nodes jsonb) returns void language plpgsql set search_path='' as $$
declare n jsonb; ids text[]; edges text[]; cyclic boolean; reachable int;
begin
  if jsonb_typeof(nodes) is distinct from 'array' or jsonb_array_length(nodes) not between 2 and 32 then
    raise exception 'O fluxo precisa de 2 a 32 blocos.';
  end if;
  select array_agg(x->>'id') into ids from jsonb_array_elements(nodes) x;
  if (select count(distinct x) from unnest(ids) x) <> cardinality(ids)
     or (select count(*) from jsonb_array_elements(nodes) x where x->>'kind'='start')<>1
     or not exists(select from jsonb_array_elements(nodes) x where x->>'kind' in ('notice','report','document','connect')) then
    raise exception 'Use um gatilho, identificadores únicos e pelo menos uma ação.';
  end if;
  for n in select value from jsonb_array_elements(nodes) loop
    if coalesce(n->>'id','') !~ '^[A-Za-z0-9_-]{1,64}$' or coalesce(n->>'kind','') not in
      ('start','margin','stock','notice','report','document','connect') or length(coalesce(n->>'text',''))>800 then
      raise exception 'Bloco inválido.';
    end if;
    if n->>'kind' in ('margin','stock') then
      if coalesce(n->>'value','') !~ '^-?[0-9]{1,12}([.][0-9]{1,6})?$' or n->>'next' is not null then raise exception 'Condição inválida.'; end if;
      edges:=array[n->>'yes',n->>'no'];
    else
      if n->>'yes' is not null or n->>'no' is not null then raise exception 'Saída inválida.'; end if;
      edges:=array[n->>'next'];
    end if;
    if (n->>'kind' in ('start','margin','stock') and cardinality(array_remove(edges,null))=0)
       or exists(select from unnest(edges) e where e is not null and e<>all(ids)) then raise exception 'Revise as conexões dos blocos.'; end if;
  end loop;
  with recursive items as (select value as n from jsonb_array_elements(nodes)),
    links(a,b) as (select items.n->>'id',b from items cross join lateral unnest(array[items.n->>'next',items.n->>'yes',items.n->>'no']) b where b is not null),
    paths(a,b) as (select * from links union select p.a,l.b from paths p join links l on l.a=p.b)
    select exists(select from paths where a=b),1+(select count(*) from paths where a=(select items.n->>'id' from items where items.n->>'kind'='start'))
    into cyclic,reachable;
  if cyclic or reachable<>cardinality(ids) then raise exception 'Remova ciclos e conecte todos os blocos ao gatilho.'; end if;
end $$;

create function nexus_space.next_time(spec jsonb, after_time timestamptz) returns timestamptz
language plpgsql stable set search_path='' as $$
declare zone text:=spec->>'zone'; day_local date; candidate timestamptz; i int; mins integer;
begin
  if spec is null then return null; end if;
  if spec->>'mode'='interval' then
    mins:=(spec->>'minutes')::int;
    if mins is null or mins not between 1 and 10080 then raise exception 'Intervalo inválido.'; end if;
    return after_time+make_interval(mins=>mins);
  end if;
  if coalesce(spec->>'mode','') not in ('daily','weekly') or coalesce(spec->>'time','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    or not exists(select from pg_timezone_names where name=zone)
    or (spec->>'mode'='weekly' and coalesce(spec->>'day','') !~ '^[0-6]$') then raise exception 'Agendamento inválido.'; end if;
  day_local:=(after_time at time zone zone)::date;
  for i in 0..7 loop
    if spec->>'mode'='weekly' and extract(dow from (day_local+i))<>(spec->>'day')::int then continue; end if;
    candidate:=((day_local+i)+(spec->>'time')::time) at time zone zone;
    if candidate>after_time then return candidate; end if;
  end loop;
  raise exception 'Não foi possível calcular o próximo horário.';
end $$;

create function nexus_space.execute_flow(c uuid,u uuid,fid uuid,title text,nodes jsonb,origin text,req_key text,sample jsonb default null)
returns uuid language plpgsql set search_path='' as $$
declare rid uuid; n jsonb; pos text; kind text; measured numeric; min_margin numeric; min_stock numeric; total int;
  details jsonb:='[]'; matched boolean; message text; doc uuid; conn uuid;
begin
  if not exists(select from public.nexus_members where company_id=c and user_id=u) then raise exception 'Vínculo encerrado.'; end if;
  insert into nexus_space.runs(company_id,owner_id,flow_id,name,source,request_key) values(c,u,fid,title,origin,req_key)
    on conflict(company_id,owner_id,request_key) do nothing returning id into rid;
  if rid is null then return (select id from nexus_space.runs where company_id=c and owner_id=u and request_key=req_key); end if;
  begin
    perform nexus_space.check_graph(nodes);
    if origin='simulation' then min_margin:=(sample->>'margin')::numeric; min_stock:=(sample->>'stock')::numeric;
    else
      select min(100*(price-cost)/nullif(price,0)) filter(where price>0),min(stock),count(*)
        into min_margin,min_stock,total from public.nexus_commercial_products where company_id=c;
    end if;
    select value->>'id' into pos from jsonb_array_elements(nodes) where value->>'kind'='start';
    while pos is not null loop
      select value into strict n from jsonb_array_elements(nodes) where value->>'id'=pos;
      kind:=n->>'kind'; message:=''; pos:=n->>'next';
      if kind in ('margin','stock') then
        measured:=case kind when 'margin' then min_margin else min_stock end;
        matched:=coalesce(measured<(n->>'value')::numeric,false);
        pos:=case when matched then n->>'yes' else n->>'no' end;
        message:=concat(case kind when 'margin' then 'Margem mínima: ' else 'Estoque comercial mínimo: ' end,
          coalesce(round(measured,2)::text,'sem dados'),' · ',case when matched then 'sim' else 'não' end);
      elsif kind='start' then message:='Fluxo iniciado';
      elsif kind='report' then
        message:=concat('Produtos: ',coalesce(total::text,'simulação'),'. Margem mínima: ',coalesce(round(min_margin,2)::text,'—'),
          '%. Estoque mínimo: ',coalesce(min_stock::text,'—'),'.');
      else
        message:=coalesce(nullif(trim(n->>'text'),''),'Condição atendida.');
        if kind='document' and origin<>'simulation' then
          doc:=gen_random_uuid();
          insert into public.nexus_office_files(company_id,user_id,id,payload)
            values(c,u,doc,jsonb_build_object('id',doc,'type','writer','name',title,'folder','Engine','body',message));
        elsif kind='connect' and origin<>'simulation' then
          select id into conn from nexus_space.connections where company_id=c and owner_id=u and id=(n->>'connection')::uuid;
          if conn is null then raise exception 'A conexão do fluxo não está disponível.'; end if;
          insert into nexus_space.deliveries(run_id,connection_id,message) values(rid,conn,message);
        end if;
      end if;
      details:=details||jsonb_build_array(jsonb_build_object('id',n->>'id','kind',kind,'message',message));
    end loop;
    update nexus_space.runs set status='ok',steps=details,finished=clock_timestamp() where id=rid;
  exception when others then
    -- All actions in this block roll back together, including queued deliveries.
    update nexus_space.runs set status='error',finished=clock_timestamp(),
      steps=jsonb_build_array(jsonb_build_object('kind','error','message',
        case when sqlstate='P0001' then sqlerrm else 'Falha ao executar o fluxo. Revise os blocos e a conexão.' end)) where id=rid;
  end;
  return rid;
end $$;

create function nexus_space.office(c uuid,u uuid,op text,d jsonb) returns jsonb language plpgsql set search_path='' as $$
declare f jsonb:=d->'file'; fid uuid:=nullif(coalesce(f->>'id',d->>'id'),'')::uuid; rev int; out_rev int;
  results jsonb; due_time timestamptz; offset_rows int:=greatest(0,coalesce((d->>'offset')::int,0));
begin
  if op='files' then
    select coalesce(jsonb_agg(to_jsonb(t) order by t.id),'[]') into results from (
      select id,revision,updated_at,payload->>'name' as name,payload->>'type' as type,payload->>'folder' as folder,
        payload->>'date' as date,payload->>'startsAt' as "startsAt", payload->'pinned' as pinned
      from public.nexus_office_files where company_id=c and user_id=u and not deleted order by id limit 100 offset offset_rows
    ) t; return results;
  elsif op='file' then
    return (select jsonb_build_object('file',payload,'revision',revision) from public.nexus_office_files where company_id=c and user_id=u and id=fid and not deleted);
  elsif op in ('save_file','delete_file') then
    rev:=(d->>'revision')::int;
    if fid is null or rev is null or rev<0 then raise exception 'Versão de arquivo inválida.'; end if;
    if op='delete_file' then
      update public.nexus_office_files set revision=revision+1,updated_at=now(),deleted=true,payload='{}'
        where company_id=c and user_id=u and id=fid and revision=rev and not deleted returning revision into out_rev;
    else
      if jsonb_typeof(f) is distinct from 'object' or octet_length(f::text)>=500000 or length(trim(coalesce(f->>'name',''))) not between 1 and 160
        or coalesce(f->>'type','') not in ('writer','sheets','notes','calendar','widgets') then raise exception 'Revise o título, tipo e tamanho do arquivo (até 480 KB).'; end if;
      if rev=0 then
        insert into public.nexus_office_files(company_id,user_id,id,payload) values(c,u,fid,f)
          on conflict do nothing returning revision into out_rev;
      else
        update public.nexus_office_files set payload=f,revision=revision+1,updated_at=now()
          where company_id=c and user_id=u and id=fid and revision=rev and not deleted returning revision into out_rev;
      end if;
    end if;
    if out_rev is null then return jsonb_build_object('conflict',true); end if;
    if op='save_file' and f->>'type'='calendar' and f->>'startsAt' is not null and f->>'reminder' is not null then
      if (f->>'reminder')::int not between 0 and 10080 then raise exception 'Antecedência inválida.'; end if;
      due_time:=(f->>'startsAt')::timestamptz-make_interval(mins=>(f->>'reminder')::int);
      insert into nexus_space.reminders as r(company_id,owner_id,file_id,due_at) values(c,u,fid,due_time)
        on conflict(company_id,owner_id,file_id) do update set due_at=excluded.due_at,
          dismissed=case when r.due_at=excluded.due_at then r.dismissed else false end;
    else delete from nexus_space.reminders where company_id=c and owner_id=u and file_id=fid; end if;
    return jsonb_build_object('revision',out_rev);
  elsif op='reminders' then
    select coalesce(jsonb_agg(to_jsonb(t) order by t.due_at),'[]') into results from (
      select r.file_id as id,r.due_at,f.payload->>'name' as name from nexus_space.reminders r
      join public.nexus_office_files f on (f.company_id,f.user_id,f.id)=(r.company_id,r.owner_id,r.file_id)
      where r.company_id=c and r.owner_id=u and not r.dismissed and r.due_at<=now() and not f.deleted order by r.due_at limit 50
    ) t; return results;
  elsif op='dismiss' then
    update nexus_space.reminders set dismissed=true where company_id=c and owner_id=u and file_id=fid; return '{}'::jsonb;
  end if;
  raise exception 'Operação de arquivo desconhecida.';
end $$;

create function nexus_space.engine(c uuid,u uuid,op text,d jsonb) returns jsonb language plpgsql set search_path='' as $$
declare fid uuid:=(d->>'id')::uuid; title text:=trim(d->>'name'); rev int:=(d->>'revision')::int;
  item nexus_space.flows%rowtype; results jsonb; rid uuid; conn uuid; provider text:=d->>'provider';
  secret text:=d->>'secret'; spec jsonb:=nullif(d->'schedule','null'); sender text:=trim(d->>'sender'); recipient text:=trim(d->>'recipient');
begin
  if op='flows' then
    select coalesce(jsonb_agg(to_jsonb(t) order by t.updated_at desc),'[]') into results from (
      select id,name,nodes,revision,schedule,next_run,updated_at from nexus_space.flows where company_id=c and owner_id=u
    ) t; return results;
  elsif op='save_flow' then
    if fid is null or length(coalesce(title,'')) not between 1 and 120 then raise exception 'Informe o nome do fluxo.'; end if;
    perform nexus_space.check_graph(d->'nodes');
    if exists(select from jsonb_array_elements(d->'nodes') n where n->>'kind'='connect' and not exists
      (select from nexus_space.connections where company_id=c and owner_id=u and id::text=n->>'connection')) then raise exception 'Selecione uma conexão para cada ação externa.'; end if;
    if rev=0 then
      insert into nexus_space.flows(id,company_id,owner_id,name,nodes) values(fid,c,u,title,d->'nodes')
        on conflict do nothing returning * into item;
    else
      update nexus_space.flows set name=title,nodes=d->'nodes',updated_at=now(),revision=revision+1
        where company_id=c and owner_id=u and id=fid and revision=rev returning * into item;
    end if;
  elsif op='schedule' then
    update nexus_space.flows set schedule=spec,next_run=nexus_space.next_time(spec,now()),revision=revision+1,updated_at=now()
      where company_id=c and owner_id=u and id=fid and revision=rev returning * into item;
  elsif op='delete_flow' then
    delete from nexus_space.flows where company_id=c and owner_id=u and id=fid and revision=rev returning * into item;
  elsif op in ('run','simulate') then
    if (d->>'request')::uuid is null then raise exception 'Identificador de execução obrigatório.'; end if;
    if op='run' then
      select * into strict item from nexus_space.flows where company_id=c and owner_id=u and id=fid for share;
      if rev is distinct from item.revision then return jsonb_build_object('conflict',true); end if;
      rid:=nexus_space.execute_flow(c,u,fid,item.name,item.nodes,'manual','manual/'||(d->>'request'));
    else
      perform nexus_space.check_graph(d->'nodes');
      rid:=nexus_space.execute_flow(c,u,null,left(coalesce(title,'Simulação'),120),d->'nodes','simulation','simulation/'||(d->>'request'),d->'sample');
    end if;
    return (select jsonb_build_object('id',id,'status',status,'steps',steps) from nexus_space.runs where id=rid);
  elsif op='runs' then
    select coalesce(jsonb_agg(to_jsonb(t) order by t.started desc,t.id desc),'[]') into results from (
      select r.id,r.name,r.source,r.status,r.started,r.finished,r.steps,coalesce((select jsonb_agg(jsonb_build_object('state',de.state,'code',de.http_status))
        from nexus_space.deliveries de where de.run_id=r.id),'[]') as deliveries from nexus_space.runs r where company_id=c and owner_id=u
        and (d->>'before' is null or (r.started,r.id)<((d->>'before')::timestamptz,(d->>'beforeId')::uuid))
        order by r.started desc,r.id desc limit 30
    ) t; return results;
  elsif op='connections' then
    select coalesce(jsonb_agg(to_jsonb(t) order by t.name),'[]') into results from (
      select id,name,provider,sender,recipient from nexus_space.connections where company_id=c and owner_id=u
    ) t; return results;
  elsif op='add_connection' then
    if length(coalesce(title,'')) not between 1 and 100 or coalesce(length(secret),0) not between 10 and 350 then raise exception 'Informe nome e credencial válidos.'; end if;
    if provider='slack' and secret ~ '^https://hooks[.]slack[.]com/services/[A-Za-z0-9]+/[A-Za-z0-9]+/[A-Za-z0-9]+$' then null;
    elsif provider='discord' and secret ~ '^https://discord[.]com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$' then null;
    elsif provider='email' and secret ~ '^re_[A-Za-z0-9_-]+$'
      and sender ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+[.][A-Za-z]{2,}$' and length(sender)<=254
      and recipient ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+[.][A-Za-z]{2,}$' and length(recipient)<=254 then null;
    else raise exception 'Credencial ou endereço incompatível com o provedor selecionado.'; end if;
    insert into nexus_space.connections(company_id,owner_id,name,provider,secret_id,sender,recipient)
      values(c,u,title,provider,vault.create_secret(secret),case when provider='email' then sender end,case when provider='email' then recipient end)
      returning id into conn;
    return jsonb_build_object('id',conn);
  elsif op='remove_connection' then
    if exists(select from nexus_space.flows f cross join lateral jsonb_array_elements(f.nodes) n where f.company_id=c and f.owner_id=u and n->>'connection'=fid::text) then
      raise exception 'Remova a conexão dos fluxos que a utilizam antes de excluir.'; end if;
    delete from nexus_space.connections where company_id=c and owner_id=u and id=fid; return '{}'::jsonb;
  else raise exception 'Operação de automação desconhecida.';
  end if;
  if item.id is null then return jsonb_build_object('conflict',true); end if;
  return jsonb_build_object('id',item.id,'revision',item.revision,'next_run',item.next_run);
end $$;

create function nexus_space.request(c uuid,op text,d jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); sid uuid:=nullif(auth.jwt()->>'session_id','')::uuid; a nexus_space.attempts%rowtype;
  expiry timestamptz; material_hex text; digest text;
begin
  if u is null or sid is null or not exists(select from auth.sessions where id=sid and user_id=u)
    or not exists(select from public.nexus_members where company_id=c and user_id=u)
    then raise exception using errcode='42501',message='Sessão ou empresa sem acesso.'; end if;
  if op='lock' then delete from nexus_space.access where company_id=c and owner_id=u and session_id=sid; return '{"unlocked":false}'; end if;
  if op='unlock' then
    insert into nexus_space.attempts(owner_id) values(u) on conflict do nothing;
    select * into a from nexus_space.attempts where owner_id=u for update;
    if a.blocked_until>clock_timestamp() then return '{"unlocked":false,"message":"Muitas tentativas. Tente novamente em 15 minutos."}'; end if;
    select pin_hash into digest from nexus_space.config where singleton;
    if digest is null then raise exception 'O PIN ainda precisa ser configurado no servidor.'; end if;
    if coalesce(d->>'pin','') !~ '^[0-9]{4}$' or extensions.crypt(d->>'pin',digest) is distinct from digest then
      update nexus_space.attempts set failures=(a.failures+1)%5,blocked_until=case when a.failures+1>=5 then clock_timestamp()+interval '15 minutes' end where owner_id=u;
      return '{"unlocked":false,"message":"PIN incorreto ou acesso temporariamente bloqueado."}';
    end if;
    update nexus_space.attempts set failures=0,blocked_until=null where owner_id=u;
    insert into nexus_space.access values(c,u,sid,clock_timestamp()+interval '30 minutes')
      on conflict(company_id,owner_id,session_id) do update set expires=excluded.expires;
    insert into nexus_space.local_keys(company_id,owner_id) values(c,u) on conflict do nothing;
  end if;
  select expires into expiry from nexus_space.access where company_id=c and owner_id=u and session_id=sid and expires>clock_timestamp();
  if op in ('unlock','status') then
    if expiry is null then return '{"unlocked":false}'; end if;
    select material into material_hex from nexus_space.local_keys where company_id=c and owner_id=u;
    return jsonb_build_object('unlocked',true,'expires',expiry,'localKey',material_hex);
  end if;
  if expiry is null then raise exception using errcode='42501',message='Desbloqueie o Nexus com o PIN.'; end if;
  if op in ('files','file','save_file','delete_file','reminders','dismiss') then return nexus_space.office(c,u,op,d); end if;
  return nexus_space.engine(c,u,op,d);
end $$;

create function public.nexus_workspace(p_company uuid,p_action text,p_data jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$select nexus_space.request(p_company,p_action,p_data)$$;
revoke all on function public.nexus_workspace(uuid,text,jsonb) from public,anon;
grant execute on function public.nexus_workspace(uuid,text,jsonb) to authenticated;

-- A committed delivery is queued once. An ambiguous provider response is recorded, never retried blindly.
create function nexus_space.tick() returns void language plpgsql security definer set search_path='' as $$
declare f nexus_space.flows%rowtype; d record; token text; url text; payload jsonb; headers jsonb; ticket bigint;
begin
  for f in select * from nexus_space.flows where next_run<=now() order by next_run limit 50 for update skip locked loop
    perform nexus_space.execute_flow(f.company_id,f.owner_id,f.id,f.name,f.nodes,'scheduler','schedule/'||f.id||'/'||extract(epoch from f.next_run));
    update nexus_space.flows set next_run=nexus_space.next_time(f.schedule,now()) where id=f.id;
  end loop;
  for d in select de.id,de.message,c.provider,c.secret_id,c.sender,c.recipient,r.name from nexus_space.deliveries de
    join nexus_space.runs r on r.id=de.run_id left join nexus_space.connections c on c.id=de.connection_id and (c.company_id,c.owner_id)=(r.company_id,r.owner_id)
    where de.state='queued' order by de.id limit 50 for update of de skip locked loop
    begin
      select decrypted_secret into strict token from vault.decrypted_secrets where id=d.secret_id;
      headers:=jsonb_build_object('Content-Type','application/json');
      if d.provider='email' then
        url:='https://api.resend.com/emails';
        headers:=headers||jsonb_build_object('Authorization','Bearer '||token,'Idempotency-Key','nexus-'||d.id);
        payload:=jsonb_build_object('from',d.sender,'to',jsonb_build_array(d.recipient),'subject',d.name,'text',d.message);
      elsif d.provider='discord' then url:=token; payload:=jsonb_build_object('content',d.message,'allowed_mentions',jsonb_build_object('parse','[]'::jsonb));
      elsif d.provider='slack' then url:=token; payload:=jsonb_build_object('text',d.message,'mrkdwn',false,'unfurl_links',false,'unfurl_media',false);
      else raise exception 'Conexão indisponível'; end if;
      select net.http_post(url:=url,body:=payload,headers:=headers,timeout_milliseconds:=8000) into ticket;
      update nexus_space.deliveries set state='sent',request_id=ticket,sent_at=clock_timestamp() where id=d.id;
    exception when others then update nexus_space.deliveries set state='failed' where id=d.id;
    end;
  end loop;
  update nexus_space.deliveries delivery set state=case when r.status_code between 200 and 299 then 'delivered'
    when r.status_code is null then 'unknown' else 'failed' end,http_status=r.status_code
    from net._http_response r where delivery.state='sent' and delivery.request_id=r.id;
  update nexus_space.deliveries set state='unknown' where state='sent' and sent_at<now()-interval '10 minutes';
  delete from nexus_space.access where expires<=now();
end $$;

revoke all on all tables in schema nexus_space from public,anon,authenticated;
revoke execute on all functions in schema nexus_space from public,anon,authenticated;
grant usage on schema nexus_space to authenticated;
grant execute on function nexus_space.request(uuid,text,jsonb) to authenticated;
select cron.schedule('nexus-os-engine-minute','* * * * *','select nexus_space.tick()');
notify pgrst,'reload schema';
