create table nexus_radar.auto_queue(id bigint primary key,term text,started timestamptz default now(),done boolean default false);
create table nexus_radar.auto_offers(sku text primary key,title text,price numeric,slug text,seen timestamptz);
revoke all on nexus_radar.auto_offers,nexus_radar.auto_queue from public,anon,authenticated;
create function nexus_radar.auto_fetch() returns void language plpgsql set search_path='' as $$
begin
 if not pg_try_advisory_xact_lock(78135232) then return; end if;
 delete from nexus_radar.auto_queue where started<now()-interval '7 days';
 delete from nexus_radar.auto_offers where seen<now()-interval '48 hours';
 insert into nexus_radar.auto_queue(id,term)
 select net.http_get('https://www.autoz.com.br/api/catalog_system/pub/products/search/'||q||'?_from=0&_to=39',timeout_milliseconds:=15000),q
 from unnest(array['aditivo','lubrificante','oleo%20motor','15w40','20w50','5w30','fluido%20freio']) q
 where not exists(select 1 from nexus_radar.auto_queue where term=q and started>now()-interval '5 hours');
end $$;
create function nexus_radar.auto_read() returns void language plpgsql set search_path='' as $$
declare j record;
begin
 for j in select a.id,a.started,r.status_code,r.content from nexus_radar.auto_queue a join net._http_response r on r.id=a.id where not a.done order by a.started for update of a skip locked loop
 if j.status_code in(200,206) and left(ltrim(j.content),1)='[' then
 begin
 insert into nexus_radar.auto_offers
 select distinct on (i->>'itemId') i->>'itemId',left(p->>'productName',220),(s#>>'{commertialOffer,Price}')::numeric,p->>'linkText',j.started
 from jsonb_array_elements(j.content::jsonb) p cross join lateral jsonb_array_elements(p->'items') i cross join lateral jsonb_array_elements(i->'sellers') s
 where s#>>'{commertialOffer,IsAvailable}'='true' and (s#>>'{commertialOffer,Price}')::numeric>0 and lower(s->>'sellerName')='autoz' and i->>'itemId' is not null and p->>'productName' ~* 'aditivo|lubrificante|[0-9]w[ /-]?[0-9]|[óo]leo.*motor|fluido.*freio'
 on conflict(sku) do update set title=excluded.title,price=excluded.price,slug=excluded.slug,seen=excluded.seen where excluded.seen>=nexus_radar.auto_offers.seen;
 exception when data_exception then raise warning 'Falha ao interpretar catálogo AutoZ'; end;
 end if;
 update nexus_radar.auto_queue set done=true where id=j.id;
 end loop;
end $$;
create function public.hydra_auto_prices(p_company uuid) returns table(sku text,title text,price numeric,slug text,seen timestamptz) language sql stable security definer set search_path='' as $$
 select a.sku,a.title,a.price,a.slug,a.seen from nexus_radar.auto_offers a where public.nexus_is_member(p_company) and a.seen>now()-interval '48 hours' order by a.seen desc,a.title limit 400
$$;
revoke execute on function public.hydra_auto_prices(uuid),nexus_radar.auto_fetch(),nexus_radar.auto_read() from public,anon,authenticated;
grant execute on function public.hydra_auto_prices(uuid) to authenticated;
select cron.schedule('hydra-auto-fetch','5 */6 * * *','select nexus_radar.auto_fetch()');
select cron.schedule('hydra-auto-read','7,14 */6 * * *','select nexus_radar.auto_read()');
select nexus_radar.auto_fetch();