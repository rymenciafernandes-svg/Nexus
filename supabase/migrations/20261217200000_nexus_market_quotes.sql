create table public.nexus_market_quotes(
 id uuid primary key default gen_random_uuid(), company_id uuid not null references public.nexus_companies(id) on delete cascade,
 product_id uuid not null references public.nexus_commercial_products(id) on delete cascade,
 uf text not null check(uf in ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO')),
 city text not null check(length(trim(city)) between 2 and 100), district text not null check(length(trim(district)) between 2 and 150),
 source text not null check(length(trim(source)) between 2 and 240),
 price numeric(12,2) not null check(price>0 and price<1000000000),
 observed date not null check(observed<=current_date),
 unique(company_id,product_id,uf,city,source,observed)
);
alter table public.nexus_market_quotes enable row level security;
revoke all on public.nexus_market_quotes from public,anon,authenticated;
grant select,insert,delete on public.nexus_market_quotes to authenticated;
create policy market_read on public.nexus_market_quotes for select to authenticated using(public.nexus_is_member(company_id));
create policy market_add on public.nexus_market_quotes for insert to authenticated with check(
 exists(select 1 from public.nexus_members m where m.company_id=nexus_market_quotes.company_id and m.user_id=auth.uid() and m.role::text in ('owner','admin'))
 and exists(select 1 from public.nexus_commercial_products p where p.company_id=nexus_market_quotes.company_id and p.id=nexus_market_quotes.product_id)
);
create policy market_remove on public.nexus_market_quotes for delete to authenticated using(
 exists(select 1 from public.nexus_members m where m.company_id=nexus_market_quotes.company_id and m.user_id=auth.uid() and m.role::text in ('owner','admin'))
);