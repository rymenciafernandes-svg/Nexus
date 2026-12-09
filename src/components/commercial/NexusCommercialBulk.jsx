'use client';
import {useMemo,useState} from 'react';
import {supabase} from '../../lib/supabase';
const brl=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export default function NexusCommercialBulk({companyId,products,onSaved}){
 const [query,setQuery]=useState(''),[category,setCategory]=useState('all'),[selected,setSelected]=useState([]),[percent,setPercent]=useState('5'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const categories=[...new Set(products.map(p=>p.category||'Sem categoria'))].sort();
 const filtered=useMemo(()=>products.filter(p=>(category==='all'||(p.category||'Sem categoria')===category)&&(p.code+' '+p.name).toLowerCase().includes(query.toLowerCase())),[products,category,query]);
 const selectedSet=new Set(selected);
 const chosen=products.filter(p=>selectedSet.has(p.id));
 const rate=Number(percent);
 const valid=percent.trim()!==''&&Number.isFinite(rate)&&rate>=-99&&rate<=500;
 const preview=chosen.map(p=>({...p,next:Math.round((Number(p.price)*(1+rate/100)+Number.EPSILON)*100)/100}));
 const changed=preview.filter(p=>Number(p.price)!==p.next);
 const toggle=id=>setSelected(prev=>prev.includes(id)?prev.filter(x=>x!==id):prev.length>=500?prev:[...prev,id]);
 const chooseVisible=()=>setSelected(prev=>[...new Set([...prev,...filtered.slice(0,500).map(p=>p.id)])].slice(0,500));
 const apply=async()=>{
  if(busy||!valid||!chosen.length)return;
  if(!window.confirm('Confirmar reajuste de '+chosen.length+' produto(s) em '+rate+'%? A alteração será salva e registrada no histórico de preços.'))return;
  setBusy(true);setError('');setMessage('');
  try{
   const {data,error:e}=await supabase.rpc('nexus_commercial_bulk_adjust',{p_company:companyId,p_product_ids:chosen.map(p=>p.id),p_percent:rate});
   if(e)throw e;
   await onSaved();setSelected([]);setMessage(data+' preços alterados e registrados no histórico.');
  }catch(e){setError(e.message||'Erro ao reajustar preços.')}finally{setBusy(false)}
 };
 return <div className="panel space-y-4"><div><h3 className="font-semibold">Reajuste em Massa</h3><p className="small mt-1">Selecione até 500 produtos comerciais. O reajuste altera apenas preços de venda, nunca custos ou dados do Controle de Estoque.</p></div>
 {error&&<p role="alert" className="text-red-300">{error}</p>}{message&&<p role="status" className="text-nexus-300">{message}</p>}
 <div className="grid md:grid-cols-3 gap-3"><input className="field" placeholder="Pesquisar produto" value={query} onChange={e=>setQuery(e.target.value)}/><select className="field" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">Todas as categorias</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}</select><label className="text-sm">Reajuste (%)<input className="field mt-1 w-full" type="number" step="0.01" min="-99" max="500" value={percent} onChange={e=>setPercent(e.target.value)}/></label></div>
 <div className="flex flex-wrap gap-2 items-center"><button className="secondary" onClick={chooseVisible}>Selecionar filtrados (até 500)</button><button className="secondary" onClick={()=>setSelected([])}>Limpar seleção</button><span className="small">{chosen.length} selecionados</span></div>
 <div className="overflow-x-auto max-h-72 overflow-y-auto"><table className="w-full text-sm"><thead><tr>{['Selecionar','Código','Produto','Preço atual'].map(x=><th key={x} className="text-left p-2 border-b border-[var(--nx-line)]">{x}</th>)}</tr></thead><tbody>{filtered.slice(0,500).map(p=><tr key={p.id}><td className="p-2"><input aria-label={'Selecionar '+p.name} type="checkbox" checked={selectedSet.has(p.id)} onChange={()=>toggle(p.id)}/></td><td className="p-2">{p.code}</td><td className="p-2">{p.name}</td><td className="p-2">{brl(p.price)}</td></tr>)}</tbody></table></div>
 {filtered.length>500&&<p className="small">Mostrando os primeiros 500 produtos. Refine a pesquisa para selecionar outros.</p>}
 <h4 className="font-semibold">Prévia do reajuste</h4>{!valid&&<p className="text-red-300">Informe percentual entre -99% e 500%.</p>}
 <p className="small">{changed.length} preços com alteração efetiva · Total antes: {brl(chosen.reduce((s,p)=>s+Number(p.price),0))} · Total depois: {valid?brl(preview.reduce((s,p)=>s+p.next,0)):'—'}</p>
 {valid&&<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Produto','Antes','Depois'].map(x=><th key={x} className="text-left p-2 border-b border-[var(--nx-line)]">{x}</th>)}</tr></thead><tbody>{preview.slice(0,12).map(p=><tr key={p.id}><td className="p-2">{p.name}</td><td className="p-2">{brl(p.price)}</td><td className="p-2">{brl(p.next)}</td></tr>)}</tbody></table></div>}
 {preview.length>12&&<p className="small">Prévia mostrando 12 de {preview.length} produtos selecionados.</p>}
 <button className="primary" disabled={busy||!valid||!changed.length} onClick={apply}>{busy?'Aplicando...':'Confirmar reajuste'}</button>
 </div>;
}
