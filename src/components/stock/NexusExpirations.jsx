'use client';
import {useEffect,useState} from 'react';
import {supabase} from '../../lib/supabase';
const initial={item:'',code:'',name:'',category:'',batch:'',date:'',quantity:'1',notes:''};
const daysUntil=date=>{const today=new Date();const a=Date.UTC(today.getFullYear(),today.getMonth(),today.getDate());const [y,m,d]=date.split('-').map(Number);return Math.round((Date.UTC(y,m-1,d)-a)/86400000)};
const csv=(rows,name)=>{const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const blob=new Blob(['\uFEFF'+rows.map(r=>r.map(q).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
export default function NexusExpirations({companyId,onExchange}){
 const [editing,setEditing]=useState(null),[classification,setClassification]=useState({term:'',category:''}),[classifying,setClassifying]=useState(false),[items,setItems]=useState([]),[groups,setGroups]=useState([]),[sector,setSector]=useState('all'),[category,setCategory]=useState('all'),[entries,setEntries]=useState([]),[currentReport,setCurrentReport]=useState(null),[productSearch,setProductSearch]=useState(''),[form,setForm]=useState(initial),[filter,setFilter]=useState('all'),[search,setSearch]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const loadProducts=async()=>{
  const all=[];
  for(let start=0;;start+=500){
    const {data,error:e}=await supabase.from('nexus_stock_items').select('id,code,name,barcode,category,active,report_group_id').eq('company_id',companyId).order('name').range(start,start+499);
    if(e)throw e;
    all.push(...(data||[]));
    if((data||[]).length<500)break;
  }
  return all;
 };
 const refresh=async()=>{
  const [a,b,c,g]=await Promise.all([
   loadProducts(),
   supabase.from('nexus_stock_expirations').select('id,item_id,batch_code,expiration_date,quantity,notes,created_at').eq('company_id',companyId).order('expiration_date').limit(1000),
   supabase.from('nexus_stock_report_current').select('report_name,product_count,updated_at').eq('company_id',companyId).maybeSingle(),
   supabase.from('nexus_stock_report_groups').select('id,name,report_name').eq('company_id',companyId).order('name')
  ]);
  if(b.error||c.error||g.error)throw new Error(b.error?.message||c.error?.message||g.error?.message);
  setItems(a);setEntries(b.data||[]);setCurrentReport(c.data);setGroups(g.data||[]);
 };
 useEffect(()=>{let active=true;setItems([]);setGroups([]);setEntries([]);setError('');if(!companyId)return;
  Promise.all([
   loadProducts(),
   supabase.from('nexus_stock_expirations').select('id,item_id,batch_code,expiration_date,quantity,notes,created_at').eq('company_id',companyId).order('expiration_date').limit(1000),
   supabase.from('nexus_stock_report_current').select('report_name,product_count,updated_at').eq('company_id',companyId).maybeSingle(),
   supabase.from('nexus_stock_report_groups').select('id,name,report_name').eq('company_id',companyId).order('name')
  ]).then(([a,b,c,g])=>{if(!active)return;if(b.error||c.error||g.error)setError(b.error?.message||c.error?.message||g.error?.message);else{setItems(a);setEntries(b.data||[]);setCurrentReport(c.data);setGroups(g.data||[])}}).catch(e=>{if(active)setError(e.message)});
  return()=>{active=false};
 },[companyId]);
 const submit=async e=>{e.preventDefault();if(busy)return;setBusy(true);setError('');setMessage('');
  try{const qty=Number(form.quantity);if(!Number.isFinite(qty)||qty<=0)throw new Error('Quantidade inválida.');
   const {error:e}=await supabase.rpc('nexus_expiry_register',{p_company:companyId,p_item:form.item||null,p_code:form.code,p_name:form.name,p_category:form.category,p_batch:form.batch,p_date:form.date,p_quantity:qty,p_notes:form.notes});
   if(e)throw e;await refresh();setForm(initial);setMessage('Validade registrada com sucesso.');
  }catch(e){setError(e.message||'Não foi possível salvar.');}finally{setBusy(false)}
 };
 const saveEdit=async e=>{
  e.preventDefault();if(busy||!editing)return;
  setBusy(true);setError('');setMessage('');
  try{
    const quantity=Number(editing.quantity);
    if(!Number.isFinite(quantity)||quantity<=0)throw new Error('Informe uma quantidade válida.');
    const {error:e}=await supabase.rpc('nexus_expiry_update',{p_company:companyId,p_expiry:editing.id,p_date:editing.expiration_date,p_quantity:quantity,p_batch:editing.batch_code,p_notes:editing.notes});
    if(e)throw e;
    await refresh();setEditing(null);setMessage('Lote atualizado com sucesso.');
  }catch(e){setError(e.message||'Não foi possível atualizar o lote.');}
  finally{setBusy(false);}
 };
 const classify=async()=>{
  if(sector==='all'||classification.term.trim().length<3||classification.category.trim().length<2){setError('Selecione um setor e informe uma palavra-chave e uma categoria.');return;}
  const count=items.filter(x=>x.active&&x.report_group_id===sector&&x.name.toLowerCase().includes(classification.term.trim().toLowerCase())).length;
  if(!count){setError('Nenhum produto corresponde à palavra-chave.');return;}
  if(!window.confirm('Classificar '+count+' produtos do setor selecionado como '+classification.category+'?'))return;
  setClassifying(true);setError('');setMessage('');
  try{
    const {data,error:e}=await supabase.rpc('nexus_classify_stock_products',{p_company:companyId,p_group:sector,p_search:classification.term.trim(),p_category:classification.category.trim()});
    if(e)throw e;
    await refresh();setMessage(data+' produtos classificados na categoria '+classification.category+'.');
  }catch(e){setError(e.message)}finally{setClassifying(false)}
 };
 const available=items.filter(x=>x.active&&(sector==='all'||x.report_group_id===sector)&&(category==='all'||(x.category||'Sem categoria')===category));
 const categories=[...new Set(items.filter(x=>x.active&&(sector==='all'||x.report_group_id===sector)).map(x=>x.category||'Sem categoria'))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 const rows=entries.map(x=>({...x,product:items.find(i=>i.id===x.item_id),days:daysUntil(x.expiration_date)}));
 const filtered=rows.filter(x=>(filter==='all'||(filter==='expired'&&x.days<0)||(filter==='soon'&&x.days>=0&&x.days<=30)||(filter==='future'&&x.days>30))&&[x.product?.name,x.product?.code,x.batch_code].some(v=>String(v||'').toLowerCase().includes(search.toLowerCase())));
 const expired=rows.filter(x=>x.days<0).length,soon=rows.filter(x=>x.days>=0&&x.days<=30).length;
 return <section className="space-y-5">
  <div className="panel"><h2 className="text-xl font-semibold">Controle de Validades</h2><p className="small mt-2">Registre lotes e acompanhe vencimentos. Os registros são separados por empresa e não alteram o saldo oficial de estoque.</p></div>
  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{[['Lotes registrados',rows.length],['Vencidos',expired],['Vencem em 30 dias',soon],['Fora do alerta',rows.length-expired-soon]].map(([label,n])=><div className="panel" key={label}><p className="small">{label}</p><p className="text-2xl font-bold mt-2">{n}</p></div>)}</div>
  {error&&<p role="alert" className="text-red-300">{error}</p>}{message&&<p role="status" className="text-nexus-300">{message}</p>}
  <div className="panel"><h3 className="font-semibold mb-3">Organizar categorias dos produtos</h3><p className="small mb-3">Escolha um setor e classifique produtos pela palavra-chave do nome, por exemplo LUBRIFICANTE ou ADITIVO. Confira a quantidade antes de confirmar.</p>
    <div className="grid md:grid-cols-3 gap-3">
      <label className="text-sm">Setor<select className="field mt-1" value={sector} onChange={e=>{setSector(e.target.value);setCategory('all');setForm(x=>({...x,item:''}))}}><option value="all">Escolha um setor</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
      <label className="text-sm">Palavra-chave<input className="field mt-1" placeholder="Ex.: LUBRIFICANTE" value={classification.term} onChange={e=>setClassification(x=>({...x,term:e.target.value}))}/></label>
      <label className="text-sm">Categoria<input className="field mt-1" placeholder="Ex.: Lubrificantes" value={classification.category} onChange={e=>setClassification(x=>({...x,category:e.target.value}))}/></label>
    </div>
    <button className="secondary mt-3" disabled={classifying||sector==='all'} onClick={classify}>{classifying?'Classificando...':'Classificar produtos encontrados'}</button>
  </div>
  <div className="panel"><h3 className="font-semibold mb-3">Registrar vencimento</h3>
  <p className="small mb-3">{items.some(x=>x.active)?'Selecione o setor e a categoria para localizar os produtos dos relatórios importados.':'Nenhum produto ativo. Importe um relatório na aba Importação e Contagem.'}</p>
  <div className="grid md:grid-cols-2 gap-3 mb-3">
    <label className="text-sm">Setor<select className="field mt-1" value={sector} onChange={e=>{setSector(e.target.value);setCategory('all');setForm(x=>({...x,item:''}))}}><option value="all">Todos os setores</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
    <label className="text-sm">Categoria<select className="field mt-1" value={category} onChange={e=>{setCategory(e.target.value);setForm(x=>({...x,item:''}))}}><option value="all">Todas as categorias</option>{categories.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
  </div>
  {items.some(x=>x.active)&&<label className="block text-sm mb-3">Buscar produto do relatório<input className="field mt-1" placeholder="Digite nome, código ou código de barras" value={productSearch} onChange={e=>setProductSearch(e.target.value)}/></label>}<form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
   <label className="text-sm md:col-span-2">Produto existente<select className="field mt-1" value={form.item} onChange={e=>setForm(x=>({...x,item:e.target.value}))}><option value="">Selecione um produto do relatório</option>{available.filter(x=>!productSearch||x.id===form.item||(x.code+" "+x.name+" "+(x.barcode||"")).toLowerCase().includes(productSearch.toLowerCase())).map(x=><option key={x.id} value={x.id}>{x.code} — {x.name}{x.barcode?' · Barras: '+x.barcode:''}</option>)}</select></label>
   {!form.item&&!items.some(x=>x.active)&&<><label className="text-sm">Código do produto<input required className="field mt-1" maxLength={60} value={form.code} onChange={e=>setForm(x=>({...x,code:e.target.value}))}/></label><label className="text-sm">Nome do produto<input required className="field mt-1" maxLength={255} value={form.name} onChange={e=>setForm(x=>({...x,name:e.target.value}))}/></label><label className="text-sm md:col-span-2">Categoria<input className="field mt-1" maxLength={100} value={form.category} onChange={e=>setForm(x=>({...x,category:e.target.value}))}/></label></>}
   <label className="text-sm">Data de vencimento<input required type="date" className="field mt-1" value={form.date} onChange={e=>setForm(x=>({...x,date:e.target.value}))}/></label>
   <label className="text-sm">Quantidade<input required type="number" min="0.001" step="0.001" className="field mt-1" value={form.quantity} onChange={e=>setForm(x=>({...x,quantity:e.target.value}))}/></label>
   <label className="text-sm">Lote<input className="field mt-1" maxLength={100} value={form.batch} onChange={e=>setForm(x=>({...x,batch:e.target.value}))}/></label>
   <label className="text-sm">Observações<input className="field mt-1" maxLength={500} value={form.notes} onChange={e=>setForm(x=>({...x,notes:e.target.value}))}/></label>
   <div className="md:col-span-2"><button className="primary" disabled={busy||(!form.item&&items.some(x=>x.active))}>{busy?'Salvando...':'Registrar validade'}</button></div>
  </form></div>
  {editing&&<div className="panel"><h3 className="font-semibold mb-3">Editar validade — {items.find(x=>x.id===editing.item_id)?.name||'Produto'}</h3><form onSubmit={saveEdit} className="grid gap-3 md:grid-cols-2">
    <label className="text-sm">Vencimento<input required type="date" className="field mt-1" value={editing.expiration_date} onChange={e=>setEditing(x=>({...x,expiration_date:e.target.value}))}/></label>
    <label className="text-sm">Quantidade<input required type="number" min="0.001" step="0.001" className="field mt-1" value={editing.quantity} onChange={e=>setEditing(x=>({...x,quantity:e.target.value}))}/></label>
    <label className="text-sm">Lote<input className="field mt-1" maxLength={100} value={editing.batch_code||''} onChange={e=>setEditing(x=>({...x,batch_code:e.target.value}))}/></label>
    <label className="text-sm">Observações<input className="field mt-1" maxLength={500} value={editing.notes||''} onChange={e=>setEditing(x=>({...x,notes:e.target.value}))}/></label>
    <div className="md:col-span-2 flex gap-2"><button className="primary" disabled={busy}>{busy?'Salvando...':'Salvar alterações'}</button><button type="button" className="secondary" onClick={()=>setEditing(null)}>Cancelar</button></div>
  </form></div>}
  <div className="panel"><div className="flex flex-wrap justify-between gap-3 mb-4"><h3 className="font-semibold">Lotes e vencimentos</h3><button className="secondary" onClick={()=>csv([['Código','Produto','Lote','Vencimento','Quantidade','Dias até vencer','Observações'],...filtered.map(x=>[x.product?.code,x.product?.name,x.batch_code,x.expiration_date,x.quantity,x.days,x.notes])],'hydra-validades.csv')}>Exportar CSV</button></div>
   <div className="flex gap-3 flex-wrap mb-4"><input className="field flex-1 min-w-48" placeholder="Buscar produto, código ou lote" value={search} onChange={e=>setSearch(e.target.value)}/><select className="field" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Todos</option><option value="expired">Vencidos</option><option value="soon">Até 30 dias</option><option value="future">Mais de 30 dias</option></select></div>
   <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Produto','Lote','Vencimento','Quantidade','Situação','Ações'].map(x=><th key={x} className="text-left p-2 border-b border-[var(--nx-line)]">{x}</th>)}</tr></thead><tbody>{filtered.map(x=><tr key={x.id}><td className="p-2">{x.product?.name||'Produto não encontrado'} <span className="small">{x.product?.code||''}</span></td><td className="p-2">{x.batch_code||'—'}</td><td className="p-2">{x.expiration_date.split('-').reverse().join('/')}</td><td className="p-2">{x.quantity}</td><td className={'p-2 '+(x.days<0?'text-red-300':x.days<=30?'text-amber-300':'text-nexus-300')}>{x.days<0?'Vencido há '+Math.abs(x.days)+' dia(s)':x.days===0?'Vence hoje':x.days<=30?'Vence em '+x.days+' dia(s)':'Dentro do prazo'}</td><td className="p-2"><button className="secondary" type="button" onClick={()=>{setEditing({id:x.id,item_id:x.item_id,expiration_date:x.expiration_date,quantity:String(x.quantity),batch_code:x.batch_code||'',notes:x.notes||''});setError('');setMessage('')}}>Editar</button>{onExchange&&x.product&&<button type="button" className="secondary ml-1" onClick={()=>onExchange(x)}>Enviar para troca</button>}</td></tr>)}</tbody></table></div>
   {!filtered.length&&<p className="small mt-3">Nenhum lote encontrado para este filtro.</p>}
   {entries.length===1000&&<p className="small mt-3">Mostrando até 1.000 registros. Amplie a consulta para obter o histórico completo.</p>}
  </div>
 </section>;
}
