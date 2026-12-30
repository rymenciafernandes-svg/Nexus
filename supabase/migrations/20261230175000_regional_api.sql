create table nexus_radar.local_shops(host text,uf text,city text,cep text,seller text,primary key(host,cep));
insert into nexus_radar.local_shops values ('supernosso.com','MG','Belo Horizonte','30130010','supernossoioalphaville'),('savegnago.com.br','SP','Ribeirão Preto','14010000','savegnagoioribeiraopreto08'),('savegnago.com.br','SP','Campinas','13010000','savegnagoiocampinas43'),('savegnago.com.br','SP','Franca','14400010','savegnagoiofranca50'),('prezunic.com.br','RJ','Rio de Janeiro','20040002','prezunicb708'),('prezunic.com.br','RJ','Niterói','24020000','prezunicb722'),('mercantilatacado.com.br','BA','Salvador','40020000','mercantilatacadob801'),('mercantilatacado.com.br','SE','Aracaju','49010000','mercantilatacadob806'),('gbarbosa.com.br','AL','Maceió','57020000','gbarbosab084'),('gbarbosa.com.br','SE','Aracaju','49010000','gbarbosab019'),('gbarbosa.com.br','BA','Salvador','40020000','gbarbosab035'),('gbarbosa.com.br','CE','Fortaleza','60025000','gbarbosab101'),('supermercadospaguemenos.com.br','SP','Campinas','13010000','superpaguemenos03'),('zaffari.com.br','RS','Porto Alegre','90010000','zaffari1110'),('atacadao.com.br','MT','Cuiabá','78005000','atacadaobr889'),('atacadao.com.br','DF','Brasília','70040902','atacadaobr295'),('atacadao.com.br','AM','Manaus','69005000','atacadaobr286'),('atacadao.com.br','PA','Belém','66010000','atacadaobr215');
create view nexus_radar.retail_terms as
 select t.*,p.name,p.category from nexus_radar.web_terms t join public.nexus_commercial_products p on p.id=t.id and p.company_id=t.company_id
 where t.company_id='b98f52e6-6720-4c8e-8ff4-47b16f86aa27' and coalesce(p.category,'') !~* 'inativo|servico|imobilizado|comodato|tabaco|alcool|alcoól' and t.label !~* 'cartaz|wobbler|adesivo-de|orelha-de-monitor|tabela-de-|cerv-|charuto|smirnoff|corote|vodka|cigarro|isqueiro|narguil|cachaca|whisky|vinho-|cerveja|tabaco|destilad|vape|nicotina|chopp|conhaque|espumante|tequila|(^|-)(gin|rum|pinga|beats)(-|$)';
create index if not exists hydra_radar_jobs_h_t on nexus_radar.web_jobs(host,term,started desc);
CREATE OR REPLACE FUNCTION nexus_radar.web_fetch()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare a record; h text;
begin
 if not pg_try_advisory_xact_lock(783115624) then return;end if;
 delete from nexus_radar.web_jobs where started<now()-interval '4 days';
 delete from nexus_radar.web_priority where requested<now()-interval '15 minutes';
 for a in
 with terms as materialized (select t.id,t.words,t.gtin,p.requested from nexus_radar.web_terms t left join nexus_radar.web_priority p on p.product=t.id),
 candidates as (select distinct id,term,requested from terms cross join lateral (values(words),('ean-'||gtin)) v(term) where term is not null),
 last_run as (select term,max(started) last_at from nexus_radar.web_jobs where host in ('supernosso.com','savegnago.com.br','prezunic.com.br','mercantilrodrigues.com.br') group by term)
 select c.term from candidates c left join last_run j using(term)
 where j.last_at is null or j.last_at<now()-case when c.requested is not null then interval '30 minutes' else interval '24 hours' end
 group by c.term,j.last_at order by max(c.requested) desc nulls last,j.last_at nulls first,c.term limit 2 loop
 foreach h in array array['supernosso.com','savegnago.com.br','prezunic.com.br','mercantilrodrigues.com.br'] loop
 if exists(select 1 from nexus_radar.web_jobs where host=h and status in ('403','429','503') and started>now()-interval '2 hours') then continue;end if;
 insert into nexus_radar.web_jobs(id,host,term) values(net.http_get('https://www.'||h||'/api/catalog_system/pub/products/search'||case when a.term like 'ean-%' then '?fq=alternateIds_Ean%3A'||substr(a.term,5)||'&' else '/'||a.term||'?' end||'_from=0&_to=9',timeout_milliseconds:=10000),h,a.term);
 end loop;
 end loop;
 delete from nexus_radar.web_priority p using nexus_radar.web_terms t where t.id=p.product and (t.words is null or exists(select from nexus_radar.web_jobs where term=t.words and started>now()-interval '30 minutes')) and (t.gtin is null or exists(select from nexus_radar.web_jobs where term='ean-'||t.gtin and started>now()-interval '30 minutes'));
end $function$
;
create function nexus_radar.regional_search() returns int language plpgsql set search_path='' as $$
declare a record; n int:=0;
begin
 if not pg_try_advisory_xact_lock(217844661) then return 0; end if;
 for a in
 with terms as materialized(select v.term,max(pr.requested) priority,bool_or(t.category<>'USO E CONSUMO') retail from nexus_radar.retail_terms t left join nexus_radar.web_priority pr on pr.product=t.id cross join lateral(values(t.words),('ean-'||t.gtin)) v(term) where v.term is not null group by v.term),
 shops as (select distinct host from nexus_radar.local_shops where host not in ('prezunic.com.br','savegnago.com.br','supernosso.com')),
 last_run as (select host,term,max(started) last_at from nexus_radar.web_jobs where host in(select host from shops) group by 1,2),
 queue as (select h.host,t.term,row_number() over(partition by h.host order by t.priority desc nulls last,j.last_at nulls first,t.retail desc,t.term not like 'ean-%' desc,md5(t.term)) rn from shops h cross join terms t left join last_run j using(host,term)
 where (j.last_at is null or j.last_at<now()-case when t.priority is not null then interval '30 minutes' else interval '24 hours' end) and not exists(select from nexus_radar.web_jobs w where w.host=h.host and w.status in ('403','429','503') and started>now()-interval '3 hours'))
 select * from queue where rn<=2 loop
 insert into nexus_radar.web_jobs(id,host,term) values(net.http_get('https://www.'||a.host||'/api/catalog_system/pub/products/search'||case when a.term like 'ean-%' then '?fq=alternateIds_Ean%3A'||substr(a.term,5)||'&' else '/'||a.term||'?' end||'_from=0&_to=9',timeout_milliseconds:=12000),a.host,a.term);
 n:=n+1;
 end loop;
 return n;
end $$;
select cron.schedule('hydra-01-regional-search','* * * * *','select nexus_radar.regional_search()');
select nexus_radar.regional_search();
create table nexus_radar.regional_jobs(id bigint primary key,host text,cep text,seller text,products jsonb,started timestamptz default now(),status text default 'pending');
create table nexus_radar.regional_prices(host text,cep text,product uuid references public.nexus_commercial_products(id) on delete cascade,sku text,slug text,title text,method text,price numeric,checked timestamptz,primary key(host,cep,product));
create index on nexus_radar.regional_jobs(started);
create function nexus_radar.pack_key(v text) returns text language sql immutable set search_path='' as $$
select regexp_replace(nexus_radar.title_key(regexp_replace(lower(v),'\m(refri|refrigerante|choc|chocolate|pet|lata|garrafa|unid|unidade|pacote|pct|pcte)\M',' ','g')),'([0-9])(gramas?|gr)$','\1g')
$$;
create materialized view nexus_radar.regional_candidates as
with catalog as materialized (select t.id,t.gtin,nexus_radar.pack_key(t.name) k from nexus_radar.retail_terms t),
hits as materialized (select distinct on(j.host,h.sku) j.host,h.sku,h.slug,h.title,h.ean,j.started from nexus_radar.web_jobs j join nexus_radar.web_hits h on h.job=j.id where j.started>now()-interval '72 hours' and j.status in ('200','206') and h.title !~* 'cerveja|vinho|vodka|whisk|tabaco|cigarro|alco[oó]l|destilad|vape|espumante|cachaça|tequila|smirnoff|chopp|narguil|isqueiro|combo|kit |fardo' and exists(select from nexus_radar.local_shops l where l.host=j.host) order by j.host,h.sku,j.started desc),
matches as (
select c.id,h.*,1 rank from catalog c join hits h on c.gtin=h.ean where c.gtin is not null
union all
select c.id,h.*,2 rank from (select id,k,count(*) over(partition by k) n from catalog where gtin is null and k ~ '[0-9](ml|kg|g|l)$' and length(k)>=8) c join hits h on c.k=nexus_radar.pack_key(h.title) where c.n=1)
select distinct on(host,id) host,id,sku,slug,title,case rank when 1 then 'EAN' else 'Nome e embalagem' end method from matches order by host,id,rank,started desc,sku;
create unique index on nexus_radar.regional_candidates(host,id);
create function nexus_radar.regional_send() returns int language plpgsql set search_path='' as $$
declare a record;n int:=0;
begin
 if not pg_try_advisory_xact_lock(217844662) then return 0; end if;
 delete from nexus_radar.regional_jobs where started<now()-interval '3 days';
 for a in
 with prev as (select j.host,j.cep,p->>'id' product,max(j.started) last_at from nexus_radar.regional_jobs j cross join lateral jsonb_array_elements(j.products) p where started>now()-interval '12 hours' group by 1,2,3),
 todo as (select c.*,l.cep,l.seller,row_number() over(partition by c.host,l.cep order by c.method,c.id) rn from nexus_radar.regional_candidates c join nexus_radar.local_shops l using(host) left join prev v on v.host=l.host and v.cep=l.cep and v.product=c.id::text where v.last_at is null and not exists(select from nexus_radar.regional_jobs j where j.host=l.host and status in ('403','429','503') and j.started>now()-interval '3 hours'))
 select host,cep,seller,jsonb_agg(to_jsonb(t)) products,jsonb_agg(jsonb_build_object('id',sku,'seller',seller,'quantity',1)) items from todo t where rn<=12 group by 1,2,3 order by random() limit 8 loop
 insert into nexus_radar.regional_jobs(id,host,cep,seller,products) values(net.http_post('https://www.'||a.host||'/api/checkout/pub/orderForms/simulation?sc=1',jsonb_build_object('items',a.items,'country','BRA','postalCode',a.cep),timeout_milliseconds:=16000),a.host,a.cep,a.seller,a.products);
 n:=n+1;
 end loop;
 return n;
end $$;
select nexus_radar.regional_send();
create function nexus_radar.regional_read() returns int language plpgsql set search_path='' as $$
declare j record; body jsonb;n int:=0;
begin
 for j in select q.*,r.status_code,r.content from nexus_radar.regional_jobs q join net._http_response r using(id) where q.status='pending' order by started limit 40 for update of q skip locked loop
 begin
 if j.status_code=200 then
 body:=j.content::jsonb;
 if body->>'postalCode'=j.cep and body->>'country'='BRA' and jsonb_array_length(body->'items')>0 then
 delete from nexus_radar.regional_prices a using jsonb_array_elements(j.products) p where a.host=j.host and a.cep=j.cep and a.product=(p->>'id')::uuid and a.checked<=j.started;
 insert into nexus_radar.regional_prices(host,cep,product,sku,slug,title,method,price,checked)
 select j.host,j.cep,(p->>'id')::uuid,p->>'sku',p->>'slug',p->>'title',p->>'method',(x->>'price')::numeric/100,j.started
 from jsonb_array_elements(body->'items') with ordinality i(x,ord) join jsonb_array_elements(j.products) p on p->>'sku'=x->>'id'
 where x->>'seller'=j.seller and x->>'availability'='available' and (x->>'price')::numeric>0 and (x->>'quantity')::numeric=1
 and exists(select from jsonb_array_elements(body->'logisticsInfo') l where (l->>'itemIndex')::int=ord-1 and jsonb_array_length(l->'slas')>0)
 on conflict(host,cep,product) do nothing;
 end if;
 end if;
 update nexus_radar.regional_jobs set status=coalesce(j.status_code::text,'error') where id=j.id;n:=n+1;
 exception when data_exception then update nexus_radar.regional_jobs set status='invalid' where id=j.id;end;
 end loop;
 return n;
end $$;
create function public.hydra_regional_prices(p_company uuid) returns table(product_id uuid,uf text,city text,district text,price numeric,observed date,source text,checked timestamptz,method text,title text)
language sql stable security definer set search_path='' as $$
select p.product,l.uf,l.city,l.city,p.price,(p.checked at time zone 'America/Campo_Grande')::date,
p.host||' · online · CEP '||l.cep||' · '||p.method||' https://www.'||p.host||'/'||p.slug||'/p',p.checked,p.method,p.title
from nexus_radar.regional_prices p join nexus_radar.local_shops l using(host,cep)
join nexus_radar.regional_candidates c on c.id=p.product and c.host=p.host and c.sku=p.sku
where p_company='b98f52e6-6720-4c8e-8ff4-47b16f86aa27' and (select public.nexus_is_member(p_company)) and p.checked>now()-interval '36 hours' and p.slug ~ '^[a-zA-Z0-9_-]+$'
$$;
revoke execute on function public.hydra_regional_prices(uuid) from public,anon;
grant execute on function public.hydra_regional_prices(uuid) to authenticated;
select cron.schedule('hydra-01-refresh-skus','4,24,44 * * * *','refresh materialized view concurrently nexus_radar.regional_candidates');
select cron.schedule('hydra-01-regional-prices','* * * * *','select nexus_radar.regional_read();select nexus_radar.regional_send()');
select nexus_radar.regional_read();select nexus_radar.regional_send();