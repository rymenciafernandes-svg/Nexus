create or replace function nexus_radar.lookup() returns void language plpgsql set search_path='' as $$
begin
 delete from nexus_radar.ean_jobs where created<now()-interval '60 days';
 insert into nexus_radar.ean_jobs(id,ean)
 select net.http_get(url:='https://prices.openfoodfacts.org/api/v1/prices?currency=BRL&size=100&page='||i||'&order_by=-date',headers:='{"User-Agent":"NexusCommercial/1.0 (https://nexusprojet.vercel.app)"}',timeout_milliseconds:=15000),'BRL-'||i
 from generate_series(1,least(10,coalesce((select (r.content::jsonb->>'pages')::int from net._http_response r join nexus_radar.ean_jobs j on j.id=r.id where j.ean='BRL-1' and r.status_code=200 order by r.id desc limit 1),1))) i
 where not exists(select 1 from nexus_radar.ean_jobs where ean='BRL-'||i and created>now()-interval '6 hours');
end $$;
create or replace function nexus_radar.read_eans() returns void language plpgsql set search_path='' as $$
declare r record;n int;
begin
 for r in select j.id,resp.status_code,resp.content from nexus_radar.ean_jobs j join net._http_response resp on resp.id=j.id and resp.created>=j.created where j.result is null and j.ean like 'BRL-%' for update of j skip locked loop
 begin
 if r.status_code=200 then
 with states(uf,label) as (values ('AC','Acre'),('AL','Alagoas'),('AP','Amapá'),('AM','Amazonas'),('BA','Bahia'),('CE','Ceará'),('DF','Distrito Federal'),('ES','Espírito Santo'),('GO','Goiás'),('MA','Maranhão'),('MT','Mato Grosso'),('MS','Mato Grosso do Sul'),('MG','Minas Gerais'),('PA','Pará'),('PB','Paraíba'),('PR','Paraná'),('PE','Pernambuco'),('PI','Piauí'),('RJ','Rio de Janeiro'),('RN','Rio Grande do Norte'),('RS','Rio Grande do Sul'),('RO','Rondônia'),('RR','Roraima'),('SC','Santa Catarina'),('SP','São Paulo'),('SE','Sergipe'),('TO','Tocantins'))
 insert into public.nexus_market_quotes(company_id,product_id,uf,city,district,source,price,observed)
 select m.company_id,m.id,s.uf,item#>>'{location,osm_address_city}',coalesce((select src.city from nexus_radar.sources src where src.city=item#>>'{location,osm_address_city}' and src.uf=s.uf and s.uf<>'DF' limit 1),'Não identificada'),
 'Open Prices · '||left(item#>>'{location,osm_name}',80)||' https://prices.openfoodfacts.org/locations/'||(item->>'location_id'),(item->>'price')::numeric,(item->>'date')::date
 from jsonb_array_elements(r.content::jsonb->'items') item
 join nexus_radar.matches m on m.gtin=item->>'product_code'
 join states s on position(', '||s.label||', Região ' in item#>>'{location,osm_display_name}')>0
 where item->>'currency'='BRL' and item->>'type'='PRODUCT' and item#>>'{location,osm_address_country_code}'='BR'
 and item->>'duplicate_of' is null and item->>'location_id' ~ '^[0-9]+$' and item#>>'{location,osm_name}' is not null
 and length(item#>>'{location,osm_address_city}') between 2 and 100
 and (item->>'date')::date between current_date-365 and current_date and (item->>'price')::numeric between 0.01 and 999999
 on conflict do nothing;
 get diagnostics n=row_count;
 update nexus_radar.ean_jobs set result='ok:'||n where id=r.id;
 else update nexus_radar.ean_jobs set result='indisponível' where id=r.id;end if;
 exception when others then update nexus_radar.ean_jobs set result=sqlstate where id=r.id;
 end;
 end loop;
end $$;
select nexus_radar.lookup();