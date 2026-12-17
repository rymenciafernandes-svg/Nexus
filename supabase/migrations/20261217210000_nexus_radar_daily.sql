create schema nexus_radar;
revoke all on schema nexus_radar from public,anon,authenticated;
create table nexus_radar.sources(uf text,city text,url text primary key check(url ~ '^https://[a-z0-9-]+[.]ola[.]click/[a-z0-9-]+$'));
insert into nexus_radar.sources values
('PA','Belém','https://fireconveniencia.ola.click/refrigerante'),
('PA','Belém','https://izumodelivery.ola.click/bebibas-pet'),
('AM','Manaus','https://lanche-ponto-ideal.ola.click/refrigerantes'),
('BA','Salvador','https://sm-distribuidora-de-bebidas.ola.click/refrigerante'),
('CE','Fortaleza','https://geladaodopaioficial.ola.click/refrigerantes-descartavel'),
('GO','Goiânia','https://mega-frango.ola.click/bebidas'),
('MA','São Luís','https://pedefeijao.ola.click/refrigerantes'),
('MT','Cuiabá','https://brota-aqui-distribuidora.ola.click/refrigerantes-aguas'),
('PB','João Pessoa','https://watsbabidas.ola.click/refrigerantes'),
('PR','Curitiba','https://distribuidora-cwb-premium.ola.click/refrigerantes-2-litros'),
('PI','Teresina','https://amorimdepositodebebidas.ola.click/bebidas-geral-refrigerantes'),
('RJ','Rio de Janeiro','https://gelochic.ola.click/refrigerantes'),
('RS','Porto Alegre','https://kit-delivery.ola.click/refrigerantes-sucos-e-aguas'),
('SC','Florianópolis','https://mp-bebidas-2.ola.click/refrigerante'),
('SP','São Paulo','https://o-ponto-da-esfiha.ola.click/bebidas'),
('AC','Rio Branco','https://fenxburguerac.ola.click/bebidas'),
('AL','Maceió','https://salgados-do-chef-3.ola.click/bebidas'),
('TO','Palmas','https://pasteizinhosgabiguga.ola.click/refrigerantes'),
('MA','São Luís','https://churrasquinho-da-katia-2.ola.click/refrigerante-de-2l'),
('PE','Recife','https://douradao-galeto.ola.click/bebidas'),
('ES','Vitória','https://churrasquinho-da-rafa-2.ola.click/bebidas'),
('MS','Campo Grande','https://9ac4bd68-e6a1-48ba-a62c-8f3d8b4b1c50.ola.click/bebidas'),
('SE','Aracaju','https://tay-lanches-pizzaria-e-acai.ola.click/bebidas'),
('AP','Macapá','https://guria-doceira.ola.click/bebidas'),
('DF','Brasília','https://pizzarianonamaria10.ola.click/bebidas'),
('RR','Boa Vista','https://cantinho-do-tacaca-2.ola.click/bebidas'),
('AL','Maceió','https://acai-do-carvalho-pastelaria.ola.click/refrigerante'),
('AL','Maceió','https://sports-burger.ola.click/bebidas'),
('RN','Natal','https://hamburgueriaginga.ola.click/bebidas'),
('RO','Porto Velho','https://sushizenpvh.ola.click/bebidas'),
('RO','Porto Velho','https://sushivip.ola.click/bebidas'),
('RO','Porto Velho','https://peixaria-dom-marinho.ola.click/bebidas'),
('MG','Belo Horizonte','https://la-borda-delivery.ola.click/bebidas'),
('MG','Belo Horizonte','https://tutto-gusto-centro-gastronomico.ola.click/refrigerantes'),
('RN','Natal','https://fias-pizza.ola.click/bebidas'),
('AL','Maceió','https://bigtempero.ola.click/bebidas');
create table nexus_radar.catalog(code text primary key, name text, ean text unique);
insert into nexus_radar.catalog values
('10804','REFRI COCA COLA LT 350ML','7894900010015'),
('10805','REFRI COCA COLA ORIGINAL PET 2L','7894900011517'),
('10808','REFRI COCA COLA PET 600ML','7894900011609'),
('10811','REFRI COCA COLA ZERO LT 350ML','7894900700015'),
('10812','REFRI COCA COLA ZERO PET 600ML',null),
('10815','REFRI FANTA LARANJA LT 350ML','7894900030013'),
('10816','REFRI FANTA LARANJA PET 2L',null),
('10820','REFRI FANTA UVA LT 350ML',null),
('10821','REFRI FANTA UVA PET 2L',null),
('10829','REFRI SPRITE PET 600ML',null),
('10834','REFRI SPRITE LT 350ML',null),
('10843','REFRI COCA COLA ZERO PET 2L','7894900701517');
create table nexus_radar.requests(id bigint primary key,url text,day date,created timestamptz default now(),result text);
create or replace function nexus_radar.offers(html text)
returns table(k text, amount numeric) language sql immutable set search_path='' as $$
 with cards as (
 select lower(regexp_replace(trim(v[1]),'[- .]+','','g')) as title,replace(v[3],',','.')::numeric as price
 from regexp_matches(html,'product-card__title"[^>]*>([^<]{1,85})</h3>(?:<p class="product-card__description"[^>]*>([^<]{0,130})</p>)?[^<]*(?:<!--[^>]*>[^<]*){0,5}<div class="product-card__price"[^>]*>R\$[[:space:] ]*([0-9]{1,3},[0-9]{2})[[:space:]]*</div>','g') v where coalesce(v[2],'') !~* '(retorn|combo|fardo|pacote|unidades|caixa|kit |grátis|vasilhame)'
 ), clean as (
 select regexp_replace(regexp_replace(regexp_replace(regexp_replace(title,'^(refrigerante|refri)',''),'(sema[cç][uú]car|zeroaçúcar|zeroaçucar|zeroacucar|zerosemaçúcar)','zero','g'),'(descartavel|descartável|garrafa|pet|lata|original|sabor|tradicional|de)','','g'),'(litros?|lts?)$','l') t,price from cards where price between 1 and 30
 ), mapped as (
 select case
 when t ~ '^coca(cola)?(2l|2000ml)$' then '10805'
 when t ~ '^coca(cola)?(zero2l|2lzero|zero2000ml|2000mlzero)$' then '10843'
 when t ~ '^coca(cola)?350ml$' then '10804'
 when t ~ '^coca(cola)?(zero350ml|350mlzero)$' then '10811'
 when t ~ '^coca(cola)?600ml$' then '10808'
 when t ~ '^coca(cola)?(zero600ml|600mlzero)$' then '10812'
 when t='fantalaranja350ml' then '10815'
 when t='fantalaranja2l' then '10816'
 when t='fantauva350ml' then '10820'
 when t='fantauva2l' then '10821'
 when t='sprite350ml' then '10834'
 when t='sprite600ml' then '10829'
 end as code,price from clean
 )
 select code,min(price) from mapped where code is not null group by code having min(price)=max(price)
$$;
create function nexus_radar.collect() returns void language plpgsql set search_path='' as $$
begin
 delete from nexus_radar.requests where created<now()-interval '60 days';
 insert into nexus_radar.requests(id,url,day)
 select net.http_get(url:=s.url,timeout_milliseconds:=15000),s.url,(now() at time zone 'America/Campo_Grande')::date
 from nexus_radar.sources s where not exists(select 1 from nexus_radar.requests r where r.url=s.url and r.created>now()-interval '6 hours');
end $$;
create function nexus_radar.process() returns void language plpgsql set search_path='' as $$
declare r record; n integer;
begin
 for r in select req.id,req.day,s.*,resp.status_code,resp.content from nexus_radar.requests req join nexus_radar.sources s on s.url=req.url join net._http_response resp on resp.id=req.id and resp.created>=req.created where req.result is null for update of req skip locked loop
 begin
 if r.status_code=200 and length(r.content)<2500000 and position(r.city||' - '||r.uf||',' in substring(r.content from 'class="label text-truncate-1-line"[^>]*>([^<]+)'))>0 then
 insert into public.nexus_market_quotes(company_id,product_id,uf,city,district,source,price,observed)
 select p.company_id,p.id,r.uf,r.city,case when r.uf='DF' then 'Ceilândia' else r.city end,
 left(regexp_replace(split_part(coalesce(substring(r.content from '<title>([^<]+)'), 'Loja'),' - Peça Online',1),'^.* - ',''),75)||' · cardápio automático '||r.url,o.amount,r.day
 from nexus_radar.offers(r.content) o join nexus_radar.catalog c on c.code=o.k
 join public.nexus_commercial_products p on p.company_id='b98f52e6-6720-4c8e-8ff4-47b16f86aa27' and p.code=c.code and p.name=c.name
 where not exists(select 1 from public.nexus_market_quotes q where q.company_id=p.company_id and q.product_id=p.id and q.observed=r.day and right(q.source,length(r.url))=r.url)
 on conflict do nothing;
 get diagnostics n=row_count;
 update nexus_radar.requests set result='ok:'||n where id=r.id;
 else update nexus_radar.requests set result='fonte indisponível ou endereço divergente' where id=r.id;end if;
 exception when others then update nexus_radar.requests set result=sqlstate where id=r.id;
 end;
 end loop;
 update nexus_radar.requests set result='timeout' where result is null and created<now()-interval '30 minutes';
end $$;
revoke all on all functions in schema nexus_radar from public,anon,authenticated;
revoke all on all tables in schema nexus_radar from public,anon,authenticated;
select cron.schedule('nexus-market-daily','10 11 * * *','select nexus_radar.collect()');
select cron.schedule('nexus-market-process','13,25 11 * * *','select nexus_radar.process()');
select nexus_radar.collect();