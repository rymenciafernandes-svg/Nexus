create function nexus_radar.valid_gtin(v text) returns boolean language sql immutable set search_path='' as $$
 select case when length(v) in(8,12,13,14) and v ~ '^[0-9]+$' and v !~ '^0+$' then
 (select sum(substr(reverse(v),i,1)::int * case when i%2=0 then 3 else 1 end)%10=0 from generate_series(1,length(v)) i) else false end
$$;
create table nexus_radar.bindings(product_id uuid primary key references public.nexus_commercial_products(id) on delete cascade, name text not null,gtin text not null check(nexus_radar.valid_gtin(gtin)),company_id uuid not null,unique(company_id,gtin));
create view nexus_radar.matches as
with counted as (
 select l.company_id,l.code,upper(trim(l.name)) as label,min(trim(l.barcode)) gtin from public.nexus_count_lines l
 where nexus_radar.valid_gtin(trim(l.barcode)) group by 1,2,3 having count(distinct trim(l.barcode))=1
), matched as (
 select p.id,p.company_id,p.name,p.code,coalesce(b.gtin,l.gtin,c.ean,case when nexus_radar.valid_gtin(p.code) then p.code end) gtin,
 case when b.gtin is not null then 'Manual' when l.gtin is not null then 'XPERT' when c.ean is not null then 'Catálogo' when nexus_radar.valid_gtin(p.code) then 'Código' end origin
 from public.nexus_commercial_products p
 left join counted l on l.company_id=p.company_id and l.code=p.code and l.label=upper(trim(p.name))
 left join nexus_radar.bindings b on b.product_id=p.id and b.name=p.name and b.company_id=p.company_id
 left join nexus_radar.catalog c on p.name=c.name and p.code=c.code
 where p.company_id='b98f52e6-6720-4c8e-8ff4-47b16f86aa27' and coalesce(p.category,'') !~* 'tabaco|cigar|alco[oó]l|inativos' and p.name !~* 'cerveja|^cerv |vinho |vodka|cigar|whisk|cachaça|vape|narguil|tabaco|^gin |licor |isqueiro|nicotina|espumante|tequila|charuto'
), counts as (select *,count(*) over(partition by company_id,gtin) n from matched)
select id,company_id,name,code,case when n=1 then gtin end gtin,case when gtin is not null and n>1 then 'Duplicado' else origin end origin from counts;
create table nexus_radar.retail(id bigint primary key, gtin text not null,requested timestamptz not null default now(),result text);
create index radar_retail_gtin on nexus_radar.retail(gtin,requested desc);
create function public.nexus_radar_inventory(p_company uuid) returns table(product_id uuid,ean text,origin text,last_check timestamptz,status text)
language sql stable security definer set search_path='' as $$
 select m.id,m.gtin,m.origin,j.requested,j.result from nexus_radar.matches m left join lateral (select requested,result from nexus_radar.retail where gtin=m.gtin order by requested desc limit 1) j on true
 where m.company_id=p_company and public.nexus_is_member(p_company) order by m.id
$$;
create function public.nexus_radar_bind(p_company uuid,p_items jsonb) returns int language plpgsql security definer set search_path='' as $$
declare n int;
begin
 if not exists(select 1 from public.nexus_members where company_id=p_company and user_id=auth.uid() and role::text in ('owner','admin')) then raise exception 'Sem permissão'; end if;
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 3000 then raise exception 'Lote inválido';end if;
 insert into nexus_radar.bindings(product_id,name,gtin,company_id)
 select m.id,m.name,i.ean,p_company from jsonb_to_recordset(p_items) i(code text,ean text)
 join nexus_radar.matches m on m.company_id=p_company and m.code=i.code
 where not exists(select 1 from nexus_radar.matches x where x.company_id=p_company and x.gtin=i.ean and x.id<>m.id)
 on conflict(product_id) do update set gtin=excluded.gtin,name=excluded.name;
 get diagnostics n=row_count;
 if n<>jsonb_array_length(p_items) then raise exception 'Confira os códigos internos e EANs repetidos.';end if;
 return n;
end $$;
create function nexus_radar.poll_store() returns void language plpgsql set search_path='' as $$
begin
 if not pg_try_advisory_xact_lock(77183519) then return; end if;
 delete from nexus_radar.retail where requested<now()-interval '45 days';
 if exists(select 1 from nexus_radar.retail where requested>now()-interval '60 minutes' and result in ('http:429','http:403')) then return;end if;
 insert into nexus_radar.retail(id,gtin)
 select net.http_get('https://www.santaluzia.com.br/api/catalog_system/pub/products/search?fq=alternateIds_Ean%3A'||a.gtin,timeout_milliseconds:=12000),a.gtin
 from (select m.gtin,max(j.requested) last_seen from nexus_radar.matches m left join nexus_radar.retail j on m.gtin=j.gtin
 where m.gtin is not null group by m.gtin having max(j.requested) is null or max(j.requested)<now()-interval '24 hours'
 order by last_seen nulls first,m.gtin limit 3) a;
end $$;
create function nexus_radar.read_store() returns void language plpgsql set search_path='' as $$
declare r record; n int;
begin
 for r in select j.*,resp.status_code,resp.content from nexus_radar.retail j join net._http_response resp on resp.id=j.id and resp.created>=j.requested where j.result is null for update of j skip locked loop
 begin
 if r.status_code=200 then
 with offers as (
 select distinct (s#>>'{commertialOffer,Price}')::numeric amount from jsonb_array_elements(r.content::jsonb) p
 cross join lateral jsonb_array_elements(p->'items') i cross join lateral jsonb_array_elements(i->'sellers') s
 where i->>'ean'=r.gtin and i->>'measurementUnit'='un' and (i->>'unitMultiplier')::numeric=1 and s->>'sellerId'='1'
 and s#>>'{commertialOffer,IsAvailable}'='true' and (s#>>'{commertialOffer,Price}')::numeric>0
 )
 insert into public.nexus_market_quotes(company_id,product_id,uf,city,district,source,price,observed)
 select m.company_id,m.id,'SP','São Paulo','São Paulo','Casa Santa Luzia · online · EAN '||r.gtin||' https://www.santaluzia.com.br/'||r.gtin,o.amount,(r.requested at time zone 'America/Campo_Grande')::date
 from offers o join nexus_radar.matches m on m.gtin=r.gtin where (select count(*) from offers)=1 on conflict do nothing;
 get diagnostics n=row_count;
 update nexus_radar.retail set result=case when n>0 then 'Cotação gravada' else 'Sem nova oferta unitária' end where id=r.id;
 else update nexus_radar.retail set result='http:'||coalesce(r.status_code::text,'timeout') where id=r.id;end if;
 exception when others then update nexus_radar.retail set result='Erro de leitura' where id=r.id;
 end;
 end loop;
 update nexus_radar.retail set result='Tempo esgotado' where result is null and requested<now()-interval '20 minutes';
end $$;
revoke all on all functions in schema nexus_radar from public,anon,authenticated;
revoke all on all tables in schema nexus_radar from public,anon,authenticated;
revoke all on function public.nexus_radar_inventory(uuid),public.nexus_radar_bind(uuid,jsonb) from public,anon;
grant execute on function public.nexus_radar_inventory(uuid),public.nexus_radar_bind(uuid,jsonb) to authenticated;
select cron.schedule('nexus-store-poll','*/3 * * * *','select nexus_radar.poll_store()');
select cron.schedule('nexus-store-read','1-59/3 * * * *','select nexus_radar.read_store()');
select nexus_radar.poll_store();