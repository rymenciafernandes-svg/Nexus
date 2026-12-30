create table public.hydra_exchange_receipts(
 id uuid primary key default gen_random_uuid(),number bigint generated always as identity unique,
 company_id uuid not null check(company_id='b98f52e6-6720-4c8e-8ff4-47b16f86aa27'),supplier text not null,
 kind text not null check(kind in ('retirada','reposição')), signer text not null,signature text not null,
 created_at timestamptz not null default clock_timestamp(),actor uuid not null,operator_name text not null,
 statement text not null,items jsonb not null
);
alter table public.hydra_exchange_receipts enable row level security;
revoke all on public.hydra_exchange_receipts from public, anon, authenticated;
grant select on public.hydra_exchange_receipts to authenticated;
create policy receipt_reader on public.hydra_exchange_receipts for select to authenticated using(public.nexus_is_member(company_id));
alter table public.hydra_exchanges add column pickup_id uuid references public.hydra_exchange_receipts(id), add column return_id uuid references public.hydra_exchange_receipts(id);
create function public.protect_signed_exchange() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' then
  if old.pickup_id is not null then raise exception 'Troca com retirada registrada'; end if;
  return old;
 end if;
 if tg_op='UPDATE' and old.pickup_id is not null then
  if row(old.id,old.pickup_id,old.supplier,old.qty,old.cost,old.product,old.reason,old.invoice,old.batch,old.code,old.barcode,old.expiry,old.requested,old.origin) is distinct from row(new.id,new.pickup_id,new.supplier,new.qty,new.cost,new.product,new.reason,new.invoice,new.batch,new.code,new.barcode,new.expiry,new.requested,new.origin)
  or new.status not in ('Aguardando entrega','Concluída','Recusada') or (old.return_id is not null and row(old.return_id,old.status,old.recovered,old.resolution) is distinct from row(new.return_id,new.status,new.recovered,new.resolution)) then raise exception 'Dados assinados protegidos'; end if;
 end if;
 return new;
end $$;
create trigger protect_signed_exchange before update or delete on public.hydra_exchanges for each row execute function public.protect_signed_exchange();
revoke insert,update on public.hydra_exchanges from authenticated;
grant insert(company_id,product,code,barcode,supplier,qty,cost,reason,requested,invoice,notes,batch,expiry,origin,status,resolution,recovered,photo),update(company_id,product,code,barcode,supplier,qty,cost,reason,requested,invoice,notes,batch,expiry,origin,status,resolution,recovered,photo) on public.hydra_exchanges to authenticated;
create function public.hydra_sign_exchange(p_items jsonb,p_kind text,p_signer text,p_signature text,p_statement text) returns uuid language plpgsql security definer set search_path='' as $$
declare cid uuid:='b98f52e6-6720-4c8e-8ff4-47b16f86aa27'; uid uuid:=auth.uid(); rec uuid; vendor text; entries jsonb:='[]'; rowx public.hydra_exchanges; n int:=0;
begin
 if uid is null or not public.nexus_is_member(cid) then raise exception 'Sem acesso'; end if;
 if p_kind not in ('retirada','reposição') or p_kind is null or coalesce(length(trim(p_signer)),0) not between 2 and 120 or coalesce(length(p_signature),0) not between 200 and 450000 or p_signature !~ '^data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$' or coalesce(jsonb_array_length(p_items),0) not between 1 and 100 then raise exception 'Assinatura inválida';end if;
 if p_statement is distinct from (case when p_kind='retirada' then 'Declaro que recebi os produtos relacionados para análise e troca junto ao fornecedor.' else 'Confirmo o recebimento integral das mercadorias de reposição relacionadas neste comprovante.' end) then raise exception 'Termo inválido'; end if;
 for rowx in select e.* from public.hydra_exchanges e where e.company_id=cid and exists(select from jsonb_to_recordset(p_items) as t(id uuid,revision int) where t.id=e.id and t.revision=e.revision) order by e.id for update loop
  vendor:=coalesce(vendor,rowx.supplier);
  if vendor<>rowx.supplier or rowx.status in ('Concluída','Recusada') or (rowx.pickup_id is null)<>(p_kind='retirada') or rowx.return_id is not null then raise exception 'Itens incompatíveis';end if;
  entries:=entries||jsonb_build_array(to_jsonb(rowx)-'photo'-'history'-'notes');
  n:=n+1;
 end loop;
 if n<>jsonb_array_length(p_items) then raise exception 'Lista alterada'; end if;
 insert into public.hydra_exchange_receipts(company_id,supplier,kind,signer,signature,actor,operator_name,statement,items) values(cid,vendor,p_kind,trim(p_signer),p_signature,uid,coalesce(auth.jwt()->>'email',uid::text),p_statement,entries) returning id into rec;
 update public.hydra_exchanges e set pickup_id=coalesce(pickup_id,rec),return_id=case when p_kind='reposição' then rec end,status=case when p_kind='retirada' then 'Aguardando entrega' else 'Concluída' end,resolution=case when p_kind='reposição' then 'Reposição de mercadoria' end,recovered=case when p_kind='reposição' then round(qty*cost,2) else 0 end where e.id in (select (v->>'id')::uuid from jsonb_array_elements(entries) v);
 return rec;
end $$;
revoke execute on function public.hydra_sign_exchange(jsonb,text,text,text,text) from public,anon;
grant execute on function public.hydra_sign_exchange(jsonb,text,text,text,text) to authenticated;