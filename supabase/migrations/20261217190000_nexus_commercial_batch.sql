create or replace function public.nexus_commercial_batch(p_company uuid,p_items jsonb,p_action text,p_rate numeric default null)
returns integer language plpgsql security definer set search_path='' as $$
declare n integer; changed integer;
begin
 if auth.uid() is null or not exists(select 1 from public.nexus_members where company_id=p_company and user_id=auth.uid() and role::text in ('admin','owner')) then raise exception 'Apenas proprietários e administradores podem executar esta operação.'; end if;
 if p_action is null or p_action not in ('margin','markup','delete','reset') or jsonb_typeof(p_items) is distinct from 'array' then raise exception 'Operação inválida'; end if;
 n:=jsonb_array_length(p_items);
 if n not between 1 and 10000 or (p_action in ('margin','markup') and (p_rate is null or p_rate<0 or p_rate>1000 or (p_action='margin' and p_rate>=100))) then raise exception 'Confira o percentual e selecione até 10.000 produtos.'; end if;
 perform p.id from public.nexus_commercial_products p where p.company_id=p_company and (p.id,p.price,p.cost) in(select i.id,i.price,i.cost from jsonb_to_recordset(p_items) i(id uuid,cost numeric,price numeric)) order by p.id for update;
 get diagnostics changed=row_count;
 if changed<>n then raise exception 'A seleção mudou. Atualize os produtos e revise a operação.'; end if;
 if p_action='delete' then
 delete from public.nexus_commercial_products where company_id=p_company and id in(select i.id from jsonb_to_recordset(p_items) i(id uuid));
 return n;
 end if;
 with prices as (
 select id,price,case when p_action='reset' then 0 when p_action='markup' then round(cost*(1+p_rate/100),2) else round(cost/(1-p_rate/100),2) end as target
 from public.nexus_commercial_products where company_id=p_company and id in(select i.id from jsonb_to_recordset(p_items) i(id uuid)) and (cost>0 or p_action='reset')
 ), updated as (
 update public.nexus_commercial_products p set price=v.target,updated_at=now() from prices v where p.id=v.id and p.company_id=p_company and v.target<>v.price returning p.id,v.price,v.target
 ) insert into public.nexus_commercial_price_history(company_id,product_id,old_price,new_price,changed_by) select p_company,id,price,target,auth.uid() from updated;
 get diagnostics changed=row_count;
 return changed;
end $$;
revoke all on function public.nexus_commercial_batch(uuid,jsonb,text,numeric) from public,anon;
grant execute on function public.nexus_commercial_batch(uuid,jsonb,text,numeric) to authenticated;