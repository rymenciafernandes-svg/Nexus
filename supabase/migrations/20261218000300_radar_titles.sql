create function nexus_radar.title_key(v text) returns text language sql immutable set search_path='' as $$
 select regexp_replace(regexp_replace(regexp_replace(lower(translate(v,'ÁÉÍÓÚÂÊÔÃÕÇáéíóúâêôãõç','AEIOUAEOAOCaeiouaeoaoc')),'^(refri |refrigerante |choc |chocolate |beb lactea )',''),'([0-9]) *(litros?|lts?)$','\1l'),'[^a-z0-9,]','','g')
$$;
create function nexus_radar.all_offers(html text) returns table(k text,amount numeric) language sql stable set search_path='' as $$
 with cards as (select nexus_radar.title_key(trim(v[1])) title,replace(v[3],',','.')::numeric price from regexp_matches(html,'product-card__title"[^>]*>([^<]{1,85})</h3>(?:<p class="product-card__description"[^>]*>([^<]{0,130})</p>)?[^<]*(?:<!--[^>]*>[^<]*){0,5}<div class="product-card__price"[^>]*>R\$[[:space:] ]*([0-9]{1,3},[0-9]{2})[[:space:]]*</div>','g') v where coalesce(v[2],'') !~* '(retorn|combo|fardo|pacote|unidades|caixa|kit |grátis|vasilhame)'
 ), products as (select min(code) as code,nexus_radar.title_key(name) title from nexus_radar.matches group by 2 having count(*)=1),
 combined as (
 select * from nexus_radar.offers(html)
 union all select p.code,c.price from cards c join products p using(title) where length(c.title)>=7 and c.title ~ '[0-9](ml|g|kg|l)$' and c.price>0)
 select k,min(amount) from combined group by k having count(distinct amount)=1
$$;

revoke all on all functions in schema nexus_radar from public,anon,authenticated;