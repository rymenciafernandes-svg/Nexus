create table nexus_radar.web_jobs (
 id bigint primary key, host text not null, term text not null, started timestamptz default now(), status text default 'pending'
);
create index web_term on nexus_radar.web_jobs(term,host,started desc);
create table nexus_radar.web_hits (
 job bigint references nexus_radar.web_jobs(id) on delete cascade, sku text, title text, ean text, slug text, price numeric, primary key(job,sku)
);
create table nexus_radar.web_priority(product uuid primary key, requested timestamptz default now());
create view nexus_radar.web_terms as
 select m.id,m.company_id,m.gtin,trim(both '-' from regexp_replace(lower(translate(m.name,'ÁÀÃÂÉÊÍÓÔÕÚÇáàãâéêíóôõúç','AAAAEEIOOOUCaaaaeeiooouc')),'[^a-z0-9]+','-','g')) label,
 (select string_agg(token,'%'||'20' order by n) from (
 select token,n from regexp_split_to_table(lower(translate(m.name,'ÁÀÃÂÉÊÍÓÔÕÚÇáàãâéêíóôõúç','AAAAEEIOOOUCaaaaeeiooouc')),'[^a-z0-9]+') with ordinality t(token,n)
 where token~'^[a-z]{3,25}$' and token not in('com','sem','und','unid','pet','refri','lata','pcte','trad','pct') order by n limit 2) x) words
 from nexus_radar.matches m where m.name !~* 'cerveja|vinho|vodka|whisk|destilad|alcool|cigar|tabaco|fumo|vape|licor|cacha|espumante|tequila|isqu[e]|\mgin\M|energ.*alcool|\mrum\M|chopp|conhaque|aperol|ice smirnoff';
revoke all on nexus_radar.web_jobs,nexus_radar.web_hits,nexus_radar.web_priority,nexus_radar.web_terms from public,anon,authenticated;
create function nexus_radar.web_fetch() returns void language plpgsql set search_path='' as $$
declare a record; h text;
begin
 if not pg_try_advisory_xact_lock(783115624) then return;end if;
 delete from nexus_radar.web_jobs where started<now()-interval '4 days';
 delete from nexus_radar.web_priority where requested<now()-interval '15 minutes';
 for a in
 with terms as materialized (select t.id,t.words,t.gtin,p.requested from nexus_radar.web_terms t left join nexus_radar.web_priority p on p.product=t.id),
 candidates as (select distinct id,term,requested from terms cross join lateral (values(words),('ean-'||gtin)) v(term) where term is not null),
 last_run as (select term,max(started) last_at from nexus_radar.web_jobs group by term)
 select c.term from candidates c left join last_run j using(term)
 where j.last_at is null or j.last_at<now()-case when c.requested is not null then interval '30 minutes' else interval '24 hours' end
 group by c.term,j.last_at order by max(c.requested) desc nulls last,j.last_at nulls first,c.term limit 2 loop
 foreach h in array array['supernosso.com','savegnago.com.br','prezunic.com.br','mercantilrodrigues.com.br'] loop
 if exists(select 1 from nexus_radar.web_jobs where host=h and status in ('403','429','503') and started>now()-interval '2 hours') then continue;end if;
 insert into nexus_radar.web_jobs(id,host,term) values(net.http_get('https://www.'||h||'/api/catalog_system/pub/products/search'||case when a.term like 'ean-%' then '?fq=alternateIds_Ean%3A'||substr(a.term,5)||'&' else '/'||a.term||'?' end||'_from=0&_to=9',timeout_milliseconds:=10000),h,a.term);
 end loop;
 end loop;
 delete from nexus_radar.web_priority p using nexus_radar.web_terms t where t.id=p.product and (t.words is null or exists(select from nexus_radar.web_jobs where term=t.words and started>now()-interval '30 minutes')) and (t.gtin is null or exists(select from nexus_radar.web_jobs where term='ean-'||t.gtin and started>now()-interval '30 minutes'));
end $$;
create function nexus_radar.web_read() returns void language plpgsql set search_path='' as $$
declare j record;
begin
 for j in select a.id,a.term,r.status_code,r.content from nexus_radar.web_jobs a join net._http_response r on r.id=a.id where a.status='pending' order by started limit 60 for update of a skip locked loop
 begin
 if j.status_code in (200,206) then
 insert into nexus_radar.web_hits
 select j.id,i->>'itemId',left(coalesce(nullif(i->>'nameComplete',''),p->>'productName'),220),i->>'ean',p->>'linkText',(s#>>'{commertialOffer,Price}')::numeric
 from jsonb_array_elements(j.content::jsonb) p cross join lateral jsonb_array_elements(p->'items') i cross join lateral (select i->'sellers'->0 s) v
 where i->>'itemId' is not null and p->>'linkText' is not null and s#>>'{commertialOffer,IsAvailable}'='true' and (s#>>'{commertialOffer,Price}')::numeric>0
 and (j.term not like 'ean-%' or i->>'ean'=substr(j.term,5))
 and p->>'productName' !~* 'cerveja|vinho|vodka|whisk|destilad|álcool|alcool|cigar|tabaco|fumo|vape|licor|cacha|espumante|tequila|\mgin\M|\mrum\M|chopp|conhaque|aperol|smirnoff'
 limit 20 on conflict do nothing;
 end if;
 update nexus_radar.web_jobs set status=coalesce(j.status_code::text,'error') where id=j.id;
 exception when data_exception then update nexus_radar.web_jobs set status='invalid' where id=j.id;end;
 end loop;
end $$;
create function public.hydra_web_prices(p_company uuid,p_product uuid,prioritize boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare t record;result jsonb;
begin
 if not coalesce(public.nexus_is_member(p_company),false) then return null;end if;
 select * into t from nexus_radar.web_terms where company_id=p_company and id=p_product;
 if not found or (t.words is null and t.gtin is null) then return null;end if;
 if prioritize then insert into nexus_radar.web_priority(product) values(p_product) on conflict(product) do update set requested=now();end if;
 with recent as (select distinct on (host,term) * from nexus_radar.web_jobs where term in (t.words,'ean-'||t.gtin) and started>now()-interval '72 hours' and status in ('200','206') order by host,term,started desc),
 offers as (select distinct on (r.host,h.sku) r.host,h.sku,h.title,h.price,h.slug,h.ean,r.started,coalesce(t.gtin=h.ean,false) exact from recent r join nexus_radar.web_hits h on h.job=r.id order by r.host,h.sku,r.started desc)
 select jsonb_build_object('checked',(select max(started) from recent),'stores',(select count(distinct host) from recent),'hits',coalesce((select jsonb_agg(o order by exact desc,price) from offers o),'[]'::jsonb)) into result;
 return result;
end $$;
revoke execute on function public.hydra_web_prices(uuid,uuid,boolean),nexus_radar.web_read(),nexus_radar.web_fetch() from public,anon,authenticated;
grant execute on function public.hydra_web_prices(uuid,uuid,boolean) to authenticated;
select cron.schedule('hydra-catalog-search','* * * * *','select nexus_radar.web_fetch()');
select cron.schedule('hydra-catalog-read','* * * * *','select nexus_radar.web_read()');
insert into nexus_radar.web_priority(product) select id from nexus_radar.web_terms where label='batata-ruffles-churrasco-68g';
select nexus_radar.web_fetch();