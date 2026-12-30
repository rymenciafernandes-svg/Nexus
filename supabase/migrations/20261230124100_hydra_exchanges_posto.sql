create table public.hydra_exchanges(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.nexus_companies(id) check(company_id='b98f52e6-6720-4c8e-8ff4-47b16f86aa27'),
 product text not null check(length(trim(product))>0),code text,barcode text, supplier text not null check(length(trim(supplier))>0),
 qty numeric(13,3) not null check(qty>0),cost numeric(14,4) not null check(cost>=0),
 reason text not null check(length(trim(reason))>0),requested date not null,invoice text,notes text,batch text,expiry date,origin uuid,
 status text not null check(status in ('Pendente','Solicitada','Aguardando entrega','Concluída','Recusada')),
 resolution text, recovered numeric(16,2) not null default 0 check(recovered>=0 and (status='Concluída' or recovered=0)),
 check((status='Concluída' and resolution is not null and resolution in ('Reposição de mercadoria','Crédito na próxima compra','Desconto em nota fiscal','Ressarcimento financeiro')) or (status<>'Concluída' and resolution is null)),
 photo text check(length(photo)<=900000 and photo like 'data:image/jpeg;base64,%'),
 has_photo boolean generated always as (photo is not null) stored,
 history jsonb not null default '[]',revision integer not null default 1,
 updated_at timestamptz not null default now());
create unique index hydra_exchange_origin on public.hydra_exchanges(origin) where origin is not null and status not in ('Concluída','Recusada');
create function public.record_exchange_change() returns trigger language plpgsql set search_path='' as $$
begin
 new.updated_at:=clock_timestamp();
 new.revision:=case when tg_op='INSERT' then 1 else old.revision+1 end;
 new.history:=case when tg_op='INSERT' then '[]'::jsonb else old.history end || jsonb_build_array(jsonb_build_object('at',new.updated_at,'status',new.status,'resolution',new.resolution,'recovered',new.recovered,'user',auth.uid()));
 return new;
end $$;
create trigger record_exchange before insert or update on public.hydra_exchanges for each row execute function public.record_exchange_change();
alter table public.hydra_exchanges enable row level security;
revoke all on public.hydra_exchanges from public,anon,authenticated;
grant select,insert,update,delete on public.hydra_exchanges to authenticated;
create policy exchange_members on public.hydra_exchanges for all to authenticated using(public.nexus_is_member(company_id)) with check(public.nexus_is_member(company_id));