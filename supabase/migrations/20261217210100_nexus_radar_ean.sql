create function public.nexus_radar_codes(p_company uuid) returns table(product_id uuid,ean text)
language sql stable security definer set search_path='' as $$
 select p.id,c.ean from public.nexus_commercial_products p join nexus_radar.catalog c on c.name=p.name and p.code=c.code
 where p.company_id=p_company and p_company='b98f52e6-6720-4c8e-8ff4-47b16f86aa27' and public.nexus_is_member(p_company)
$$;
revoke all on function public.nexus_radar_codes(uuid) from public,anon;
grant execute on function public.nexus_radar_codes(uuid) to authenticated;
create table nexus_radar.ean_jobs(id bigint primary key,ean text,created timestamptz default now(),result text);
create function nexus_radar.lookup() returns void language plpgsql set search_path='' as $$
begin
 delete from nexus_radar.ean_jobs where created<now()-interval '60 days';
 insert into nexus_radar.ean_jobs(id,ean)
 select net.http_get(url:='https://prices.openfoodfacts.org/api/v1/prices?product_code='||c.ean||'&currency=BRL&size=50&order_by=-date',headers:='{"User-Agent":"NexusCommercial/1.0 (https://nexusprojet.vercel.app)"}',timeout_milliseconds:=15000),c.ean from nexus_radar.catalog c
 where c.ean ~ '^[0-9]{13}$' and not exists(select 1 from nexus_radar.ean_jobs j where j.ean=c.ean and j.created>now()-interval '6 hours');
end $$;
create function nexus_radar.read_eans() returns void language plpgsql set search_path='' as $$
declare r record; n integer;
begin
 for r in select j.id,j.ean,resp.status_code,resp.content from nexus_radar.ean_jobs j join net._http_response resp on j.id=resp.id and resp.created>=j.created where j.result is null for update of j skip locked loop
 begin
 if r.status_code=200 then
 insert into public.nexus_market_quotes(company_id,product_id,uf,city,district,source,price,observed)
 select p.company_id,p.id,s.uf,s.city,s.city,'Open Prices · '||left(item#>>'{location,osm_name}',80)||' https://prices.openfoodfacts.org/locations/'||(item->>'location_id'),(item->>'price')::numeric,(item->>'date')::date
 from jsonb_array_elements(r.content::jsonb->'items') item
 join nexus_radar.catalog c on c.ean=item->>'product_code' and c.ean=r.ean
 join public.nexus_commercial_products p on p.code=c.code and p.name=c.name and p.company_id='b98f52e6-6720-4c8e-8ff4-47b16f86aa27'
 join (select distinct uf,city from nexus_radar.sources where uf<>'DF') s on lower(s.city)=lower(item#>>'{location,osm_address_city}')
 where item->>'currency'='BRL' and item->>'type'='PRODUCT' and item#>>'{location,osm_address_country_code}'='BR'
 and item->>'duplicate_of' is null and item->>'location_id' ~ '^[0-9]+$' and item#>>'{location,osm_name}' is not null
 and (item->>'date')::date between current_date-365 and current_date and (item->>'price')::numeric between 1 and 30
 on conflict do nothing;
 get diagnostics n=row_count;
 update nexus_radar.ean_jobs set result='ok:'||n where id=r.id;
 else update nexus_radar.ean_jobs set result='indisponível' where id=r.id;end if;
 exception when others then update nexus_radar.ean_jobs set result=sqlstate where id=r.id;
 end;
 end loop;
end $$;
revoke all on all functions in schema nexus_radar from public,anon,authenticated;
revoke all on all tables in schema nexus_radar from public,anon,authenticated;
select cron.schedule('nexus-radar-ean','16 11 * * *','select nexus_radar.lookup()');
select cron.schedule('nexus-radar-ean-read','20,30 11 * * *','select nexus_radar.read_eans()');
select nexus_radar.lookup();