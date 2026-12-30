create table public.hydra_exchange_bonus(
 company_id uuid not null check(company_id='b98f52e6-6720-4c8e-8ff4-47b16f86aa27'),
 exchange_id uuid primary key references public.hydra_exchanges(id),
 nfe text not null check(nfe ~ '^[0-9]{44}$'),line_no integer not null check(line_no>0),
 supplier text not null,product text not null,qty numeric not null check(qty>0),
 confirmed_at timestamptz not null default now(),confirmed_by uuid not null,
 unique(company_id,nfe,line_no));
alter table public.hydra_exchange_bonus enable row level security;
revoke all on public.hydra_exchange_bonus from public,anon,authenticated;
grant select on public.hydra_exchange_bonus to authenticated;
create policy bonus_read on public.hydra_exchange_bonus for select to authenticated using(public.nexus_is_member(company_id));
create function public.hydra_confirm_bonus(p_id uuid,p_revision integer,p_key text,p_line integer,p_qty numeric,p_supplier text,p_product text,p_signer text default null,p_signature text default null,p_statement text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare cid uuid:='b98f52e6-6720-4c8e-8ff4-47b16f86aa27';x public.hydra_exchanges; receipt uuid;
begin
 if auth.uid() is null or not public.nexus_is_member(cid) then raise exception 'Sem acesso';end if;
 select * into x from public.hydra_exchanges where id=p_id and company_id=cid and revision=p_revision and status not in ('Concluída','Recusada') for update;
 if not found or p_qty is distinct from x.qty or length(p_product)>250 or length(p_supplier)>180 then raise exception 'Conferência inválida';end if;
 insert into public.hydra_exchange_bonus(company_id,exchange_id,nfe,line_no,supplier,product,qty,confirmed_by) values(cid,p_id,p_key,p_line,p_supplier,p_product,p_qty,auth.uid());
 if x.pickup_id is not null then
 receipt:=public.hydra_sign_exchange(jsonb_build_array(jsonb_build_object('id',p_id,'revision',p_revision)),'reposição',p_signer,p_signature,p_statement);
 else
 update public.hydra_exchanges set status='Concluída',resolution='Reposição de mercadoria',recovered=round(qty*cost,2) where id=p_id;
 end if;
 update public.hydra_exchanges set notes=concat_ws(E'\n',nullif(notes,''),'Reposição conferida por XML · NF-e '||p_key||' · item '||p_line||' · '||p_supplier) where id=p_id;
 return receipt;
end $$;
revoke execute on function public.hydra_confirm_bonus(uuid,integer,text,integer,numeric,text,text,text,text,text) from public,anon;
grant execute on function public.hydra_confirm_bonus(uuid,integer,text,integer,numeric,text,text,text,text,text) to authenticated;