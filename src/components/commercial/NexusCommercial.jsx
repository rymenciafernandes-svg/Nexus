'use client';
import {useEffect,useState} from 'react';
import {supabase} from '../../lib/supabase';
const money=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const margin=(p,c)=>p>0?(p-c)/p*100:0;
const markup=(p,c)=>c>0?(p-c)/c*100:0;
async function allStock(companyId){
 const out=[];
 for(let offset=0;;offset+=500){
  const {data,error}=await supabase.from('nexus_stock_items').select('id,code,name,category,quantity,barcode,report_group_id').eq('company_id',companyId).eq('active',true).order('code').range(offset,offset+499);
  if(error)throw error;
  out.push(...(data||[]));
  if((data||[]).length<500)break;
 }
 return out;
}
export default function NexusCommercial({companyId}){
 const [products,setProducts]=useState([]),[groups,setGroups]=useState([]),[history,setHistory]=useState([]),[tab,setTab]=useState('products'),[editing,setEditing]=useState(null),[query,setQuery]=useState(''),[sector,setSector]=useState('all'),[category,setCategory]=useState('all'),[page,setPage]=useState(0),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[message,setMessage]=useState(''),[mode,setMode]=useState('margin'),[sim,setSim]=useState({cost:'100',price:'150'}),[compare,setCompare]=useState(['','']);
 const fetchData=async()=>{
  const [stock,priceResult,groupResult,historyResult]=await Promise.all([
   allStock(companyId),
   supabase.from('nexus_commercial_products').select('id,code,cost,price').eq('company_id',companyId).limit(10000),
   supabase.from('nexus_stock_report_groups').select('id,name').eq('company_id',companyId).order('name'),
   supabase.from('nexus_commercial_price_history').select('*').eq('company_id',companyId).order('changed_at',{ascending:false}).limit(500)
  ]);
  if(priceResult.error||groupResult.error||historyResult.error)throw new Error(priceResult.error?.message||groupResult.error?.message||historyResult.error?.message);
  const prices=new Map((priceResult.data||[]).map(p=>[p.code,p]));
  return {products:stock.map(p=>({...p,cost:Number(prices.get(p.code)?.cost||0),price:Number(prices.get(p.code)?.price||0),commercialId:prices.get(p.code)?.id||null})),groups:groupResult.data||[],history:historyResult.data||[]};
 };
 useEffect(()=>{let live=true;setLoading(true);setProducts([]);setError('');setSector('all');setCategory('all');setPage(0);
  fetchData().then(x=>{if(live){setProducts(x.products);setGroups(x.groups);setHistory(x.history)}}).catch(e=>{if(live)setError(e.message)}).finally(()=>{if(live)setLoading(false)});
  return()=>{live=false};
 },[companyId]);
 const save=async e=>{e.preventDefault();if(busy||!editing)return;setBusy(true);setError('');setMessage('');
  try{
   const cost=Number(editing.cost),price=Number(editing.price);
   if(!Number.isFinite(cost)||!Number.isFinite(price)||cost<0||price<0)throw new Error('Informe valores válidos.');
   const {error:e}=await supabase.rpc('nexus_commercial_set_stock_price',{p_company:companyId,p_stock_item:editing.id,p_cost:cost,p_price:price});
   if(e)throw e;
   const data=await fetchData();setProducts(data.products);setGroups(data.groups);setHistory(data.history);setEditing(null);setMessage('Custo e preço salvos. Histórico atualizado quando houver alteração do preço.');
  }catch(e){setError(e.message||'Não foi possível salvar')}finally{setBusy(false)}
 };
 const sectors=groups.filter(g=>g.id===sector);
 const categories=[...new Set(products.filter(p=>sector==='all'||p.report_group_id===sector).map(p=>p.category||'Sem categoria'))].sort();
 const filtered=products.filter(p=>(sector==='all'||p.report_group_id===sector)&&(category==='all'||(p.category||'Sem categoria')===category)&&(p.code+' '+p.name+' '+(p.barcode||'')).toLowerCase().includes(query.toLowerCase()));
 const pageRows=filtered.slice(page*50,(page+1)*50);
 const priced=products.filter(p=>p.commercialId),totalCost=priced.reduce((s,p)=>s+p.cost*p.quantity,0),totalSales=priced.reduce((s,p)=>s+p.price*p.quantity,0);
 const current=products.find(p=>p.id===editing?.id);
 return <section className="space-y-5">
  <div className="panel"><h2 className="text-xl font-semibold">Análise Comercial</h2><p className="small mt-2">Produtos e quantidades vêm dos relatórios XPERT ativos do Controle de Estoque. Cadastre apenas custo e preço de venda; a importação de estoque não altera esses valores.</p></div>
  {loading&&<p className="small">Carregando produtos dos relatórios...</p>}
  {error&&<p className="text-red-300" role="alert">{error}</p>}{message&&<p className="text-emerald-300" role="status">{message}</p>}
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[['Produtos ativos',products.length],['Com preços cadastrados',priced.length],['Custo dos itens precificados',money(totalCost)],['Lucro bruto potencial',money(totalSales-totalCost)]].map(([label,value])=><div className="panel" key={label}><p className="small">{label}</p><p className="text-lg font-semibold mt-2">{value}</p></div>)}</div>
  <div className="flex flex-wrap gap-2">{[['products','Análise Inteligente'],['sim','Simular Margem'],['compare','Comparador'],['history','Histórico de Preços']].map(([id,label])=><button key={id} className={tab===id?'primary':'secondary'} onClick={()=>setTab(id)}>{label}</button>)}</div>
  {tab==='products'&&<div className="panel">
   <div className="grid gap-3 md:grid-cols-3 mb-4">
    <input className="field" placeholder="Nome, código ou barras" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/>
    <select className="field" value={sector} onChange={e=>{setSector(e.target.value);setCategory('all');setPage(0)}}><option value="all">Todos os setores</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>
    <select className="field" value={category} onChange={e=>{setCategory(e.target.value);setPage(0)}}><option value="all">Todas as categorias</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}</select>
   </div>
   <div className="flex flex-wrap justify-between gap-2 mb-3"><p className="small">{filtered.length} produtos encontrados · Página {page+1} de {Math.max(1,Math.ceil(filtered.length/50))}</p><select className="field" value={mode} onChange={e=>setMode(e.target.value)}><option value="margin">Margem real</option><option value="markup">Markup</option></select></div>
   <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Produto','Setor','Categoria','Qtd. XPERT','Custo','Venda','Lucro/un.','Percentual','Ação'].map(x=><th key={x} className="text-left p-2 border-b border-[#294236]">{x}</th>)}</tr></thead><tbody>{pageRows.map(p=><tr key={p.id}><td className="p-2">{p.name}<div className="small">{p.code}</div></td><td className="p-2">{groups.find(g=>g.id===p.report_group_id)?.name||'—'}</td><td className="p-2">{p.category||'—'}</td><td className="p-2">{p.quantity}</td><td className="p-2">{p.commercialId?money(p.cost):'Não informado'}</td><td className="p-2">{p.commercialId?money(p.price):'Não informado'}</td><td className="p-2">{p.commercialId?money(p.price-p.cost):'—'}</td><td className="p-2">{p.commercialId?(mode==='margin'?margin(p.price,p.cost):markup(p.price,p.cost)).toFixed(2)+'%':'—'}</td><td className="p-2"><button className="secondary" onClick={()=>setEditing({id:p.id,cost:String(p.cost),price:String(p.price)})}>Definir preços</button></td></tr>)}</tbody></table></div>
   {!filtered.length&&!loading&&<p className="small mt-3">Nenhum produto encontrado. Publique um relatório XPERT na aba Importação e Contagem.</p>}
   <div className="flex gap-2 mt-3"><button className="secondary" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Anterior</button><button className="secondary" disabled={(page+1)*50>=filtered.length} onClick={()=>setPage(p=>p+1)}>Próxima</button></div>
  </div>}
  {tab==='sim'&&<div className="panel max-w-2xl"><h3 className="font-semibold mb-3">Simulador de margem</h3><div className="grid grid-cols-2 gap-3">{[['cost','Custo (R$)'],['price','Preço de venda (R$)']].map(([key,label])=><label key={key} className="text-sm">{label}<input type="number" min="0" step="0.01" className="field mt-1" value={sim[key]} onChange={e=>setSim(x=>({...x,[key]:e.target.value}))}/></label>)}</div><div className="grid grid-cols-2 gap-3 mt-4">{[['Lucro bruto',money(Number(sim.price)-Number(sim.cost))],['Margem real',margin(Number(sim.price),Number(sim.cost)).toFixed(2)+'%'],['Markup',markup(Number(sim.price),Number(sim.cost)).toFixed(2)+'%']].map(([k,v])=><div key={k} className="border border-[#294236] rounded-lg p-3"><div className="small">{k}</div><div className="font-semibold">{v}</div></div>)}</div><p className="small mt-3">Simulação local: não altera preços salvos.</p></div>}
  {tab==='compare'&&<div className="panel"><h3 className="font-semibold mb-3">Comparador de produtos</h3><div className="grid md:grid-cols-2 gap-3">{[0,1].map(i=><div key={i}><select className="field w-full" value={compare[i]} onChange={e=>setCompare(x=>x.map((v,j)=>i===j?e.target.value:v))}><option value="">Escolha um produto</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>{products.filter(p=>p.id===compare[i]).map(p=><div key={p.id} className="mt-3 space-y-2"><p>Preço: {p.commercialId?money(p.price):'Não informado'}</p><p>Custo: {p.commercialId?money(p.cost):'Não informado'}</p><p>Lucro: {p.commercialId?money(p.price-p.cost):'—'}</p><p>Margem real: {p.commercialId?margin(p.price,p.cost).toFixed(2)+'%':'—'}</p></div>)}</div>)}</div></div>}
  {tab==='history'&&<div className="panel"><h3 className="font-semibold mb-3">Histórico de alterações de preço</h3><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Data','Produto','Preço anterior','Novo preço'].map(x=><th className="p-2 text-left border-b border-[#294236]" key={x}>{x}</th>)}</tr></thead><tbody>{history.map(h=><tr key={h.id}><td className="p-2">{new Date(h.changed_at).toLocaleString('pt-BR')}</td><td className="p-2">{products.find(p=>p.commercialId===h.product_id)?.name||'Produto não ativo'}</td><td className="p-2">{money(h.old_price)}</td><td className="p-2">{money(h.new_price)}</td></tr>)}</tbody></table></div></div>}
  {editing&&<div className="panel max-w-2xl"><h3 className="font-semibold mb-3">Definir custo e preço — {current?.name||''}</h3><p className="small mb-3">Código {current?.code||''} · Saldo XPERT {current?.quantity||0}. Nome e quantidade são controlados pelo relatório, não por esta tela.</p><form onSubmit={save} className="grid md:grid-cols-2 gap-3">{[['cost','Custo (R$)'],['price','Preço de venda (R$)']].map(([key,label])=><label key={key} className="text-sm">{label}<input required className="field mt-1" type="number" min="0" step="0.01" value={editing[key]} onChange={e=>setEditing(x=>({...x,[key]:e.target.value}))}/></label>)}<div className="md:col-span-2 flex gap-2"><button disabled={busy} className="primary">{busy?'Salvando...':'Salvar preços'}</button><button type="button" className="secondary" onClick={()=>setEditing(null)}>Cancelar</button></div></form></div>}
 </section>;
}
