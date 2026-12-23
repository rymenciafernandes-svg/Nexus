'use client';
import {useEffect,useState} from 'react';
import {saveSnapshot,snapshot} from './tools/planning';
import FlowStudio from './tools/FlowStudio';
import PriceIntelligence from './tools/PriceIntelligence';
import PlanningViews from './tools/PlanningViews';
import FinancialPlanningViews from './tools/FinancialPlanningViews';
import ReportsView from './tools/ReportsView';
import AlertsView from './tools/AlertsView';
import MarginSimulator from './tools/MarginSimulator';
import ProductCompareView from './tools/ProductCompareView';
import BulkRepriceView from './tools/BulkRepriceView';
import Market from './tools/Market';
import NexusStudio from '../studio/NexusStudio';
import NexusCommercialEvolution from './NexusCommercialEvolution';
import Papa from 'papaparse';
import NexusCommercialPlanning from './NexusCommercialPlanning';
import NexusCommercialBulk from './NexusCommercialBulk';
import {supabase} from '../../lib/supabase';
const money=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const margin=(p,c)=>p>0?(p-c)/p*100:0,markup=(p,c)=>c>0?(p-c)/c*100:0;
const blank={id:null,code:'',name:'',category:'',cost:'0',price:'0',stock:'0'};
const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const number=s=>{const v=String(s??'').trim().replace(/R\$/gi,'').replace(/\s/g,'');if(!v)return null;const t=v.includes(',')?v.replace(/\./g,'').replace(',','.'):v;return /^\d+(\.\d+)?$/.test(t)?Number(t):NaN};
const keys={code:['codigo','cod','codigoproduto','codproduto','sku'],name:['produto','descricao','nome','nomeproduto'],category:['categoria','grupo','departamento','subgrupo'],cost:['custo','custounitario','precocusto','precocompra','valorcusto','vlcusto'],price:['preco','precovenda','precodevenda','valorvenda','vlvenda','precounitario'],stock:['estoque','quantidade','saldo','qtd']};
function parseCommercial(text){
 const rows=Papa.parse(text,{delimiter:text.trimStart().startsWith('"",""')?',':'',skipEmptyLines:'greedy'}).data;let head=-1,columns={};
 for(let i=0;i<Math.min(rows.length,100);i++){const row=rows[i];const found={};row.forEach((v,j)=>{const k=normalize(v);Object.entries(keys).forEach(([key,options])=>{if(options.includes(k)&&found[key]===undefined)found[key]=j})});if(found.code!==undefined&&found.name!==undefined&&(found.cost!==undefined||found.price!==undefined)){head=i;columns=found;break}}
 if(rows.some(row=>row.some(v=>normalize(v).includes('relatoriodemargemdelucrosobreprodutos')))){
  const byCode=new Map(),errors=[];let category='',location='';let hasLoja=false;
  for(let i=0;i<rows.length;i++){
   const row=rows[i],first=String(row[0]??'').trim();
   if(normalize(first)==='localdevenda'){location=row.map(normalize).find(v=>v==='loja'||v==='estoque')||'';if(location==='loja'){hasLoja=true}category='';continue}
   if(normalize(first)==='grupo'){category=String(row.filter(v=>String(v??'').trim()).slice(-1)[0]||'').trim().slice(0,100);continue}
   if(location!=='loja'||!/^\d{1,60}$/.test(first)||String(row[1]??'').trim()!=='-')continue;
   const cells=row.slice(2).map(v=>String(v??'').trim()).filter(Boolean);
   const pct=cells.findLastIndex(v=>/%$/.test(v));
   if(pct<4){errors.push('Linha '+(i+1)+': campos não identificados');continue}
   const [cost,stock,price]=cells.slice(pct-3,pct).map(number);
   if([cost,stock,price].some(v=>v===null||!Number.isFinite(v)||v<0)){errors.push('Linha '+(i+1)+': valor inválido');continue}
   const name=cells.slice(0,pct-3).join(' ');
   if(!name)continue;
   byCode.set(first,{code:first,name:name.slice(0,255),category,cost:cost>0?cost:null,price:price>0?price:null,stock});
  }
  const items=Array.from(byCode.values());
  if(!hasLoja)throw new Error('Seção LOJA não encontrada.');
  if(!items.some(p=>p.stock>0&&p.price>0))throw new Error('Nenhuma venda com quantidade positiva reconhecida. Importação bloqueada.');
  if(!items.length)throw new Error('Nenhum produto válido encontrado no relatório de margem XPERT.');
  return {items,errors,columns:{format:'xpert-margin-report'}};
 }
 if(head<0)throw new Error('Cabeçalho comercial não encontrado. O CSV precisa de Código, Produto e Custo ou Preço de Venda.');
 const items=[],errors=[],seen=new Set();
 for(let i=head+1;i<rows.length;i++){const row=rows[i];if(row.some(v=>normalize(v)==='codigo')&&row.some(v=>normalize(v)==='produto'))continue;
 const get=k=>columns[k]===undefined?'':String(row[columns[k]]??'').trim();
 const code=get('code'),name=get('name');if(!code||!name||/^total/i.test(name))continue;
 const cost=number(get('cost')),price=number(get('price')),stock=number(get('stock'));
 if(code.length>60||name.length>255||[cost,price,stock].some(v=>v!==null&&(!Number.isFinite(v)||v<0))){errors.push('Linha '+(i+1)+': valores inválidos');continue}
 if(seen.has(code)){errors.push('Linha '+(i+1)+': código duplicado '+code);continue}seen.add(code);
 items.push({code,name,category:get('category').slice(0,100),cost,price,stock});
 }
 if(!items.length)throw new Error('Nenhum produto comercial válido encontrado.');
 return {items,errors,columns};
}
export default function NexusCommercial({companyId,companyRole,account,view='analysis'}){
 const [targetMargin,setTargetMargin]=useState('30'),[products,setProducts]=useState([]),[history,setHistory]=useState([]),[preview,setPreview]=useState(null),[fileName,setFileName]=useState(''),[form,setForm]=useState(null),[query,setQuery]=useState(''),[page,setPage]=useState(0),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[message,setMessage]=useState(''),[mode,setMode]=useState('margin'),[sim,setSim]=useState({cost:'100',price:'150'}),[compare,setCompare]=useState(['','']);
 const load=async()=>{
  const all=[];for(let start=0;;start+=500){const {data,error:e}=await supabase.from('nexus_commercial_products').select('*').eq('company_id',companyId).order('code').range(start,start+499);if(e)throw e;all.push(...(data||[]));if((data||[]).length<500)break}
  const {data:h,error:e}=await supabase.from('nexus_commercial_price_history').select('*').eq('company_id',companyId).order('changed_at',{ascending:false}).limit(500);if(e)throw e;
  setProducts(all);setHistory(h||[]);return all;
 };
 useEffect(()=>{let live=true;setLoading(true);setProducts([]);setPreview(null);setError('');(async()=>{try{const all=[];for(let start=0;;start+=500){const {data,error:e}=await supabase.from('nexus_commercial_products').select('*').eq('company_id',companyId).order('code').range(start,start+499);if(e)throw e;all.push(...(data||[]));if((data||[]).length<500)break}const {data:h,error:e}=await supabase.from('nexus_commercial_price_history').select('*').eq('company_id',companyId).order('changed_at',{ascending:false}).limit(500);if(e)throw e;if(live){setProducts(all);setHistory(h||[])}}catch(e){if(live)setError(e.message)}finally{if(live)setLoading(false)}})();return()=>{live=false}},[companyId]);
 const readFile=async file=>{if(!file)return;setError('');setMessage('');if(file.size>12*1024*1024){setError('Arquivo maior que 12 MB.');return}try{const buf=await file.arrayBuffer();let text=new TextDecoder('utf-8').decode(buf);if(text.includes('\uFFFD'))text=new TextDecoder('windows-1252').decode(buf);const result=parseCommercial(text);setPreview(result);setFileName(file.name)}catch(e){setPreview(null);setError(e.message)}};
 const publish=async()=>{if(!preview||busy)return;if(!window.confirm('Importar '+preview.items.length+' produtos para a Análise Comercial? Produtos existentes serão atualizados apenas nos campos informados. O Controle de Estoque não será alterado.'))return;setBusy(true);setError('');setMessage('');try{for(let i=0;i<preview.items.length;i+=300){const {error:e}=await supabase.rpc('nexus_commercial_import',{p_company:companyId,p_products:preview.items.slice(i,i+300)});if(e)throw new Error('Lote '+(Math.floor(i/300)+1)+': '+e.message)}const saved=await load();const byCode=new Map(saved.map(p=>[String(p.code),p]));const differences=[];for(const p of preview.items){const actual=byCode.get(String(p.code));if(!actual){differences.push(p.code+': ausente');continue}for(const key of ['cost','price','stock']){if(p[key]!=null&&(actual[key]==null||Math.abs(Number(actual[key])-Number(p[key]))>0.00051))differences.push(p.code+' '+key+': esperado '+p[key]+', gravado '+actual[key])}}if(differences.length)throw new Error('Importação com '+differences.length+' divergências. '+differences.slice(0,5).join('; '));try{saveSnapshot(companyId+":"+account,snapshot(preview.items.map(p=>byCode.get(String(p.code))),mode,fileName))}catch(localError){setError('Importação concluída. Não foi possível guardar a cópia local para comparação. '+localError.message)}setPreview(null);setMessage('Importação verificada: '+preview.items.length+' produtos; '+preview.items.filter(p=>p.price>0).length+' preços positivos no arquivo; quantidade '+preview.items.reduce((s,p)=>s+Number(p.stock||0),0).toLocaleString('pt-BR')+'. Campos informados conferidos no banco.')}catch(e){setError(e.message+' Os lotes anteriores podem ter sido salvos; confira antes de repetir.')}finally{setBusy(false)}};
 const save=async e=>{e.preventDefault();if(busy)return;setBusy(true);setError('');setMessage('');try{const {error:e}=await supabase.rpc('nexus_commercial_save',{p_company:companyId,p_id:form.id,p_code:form.code,p_name:form.name,p_category:form.category,p_cost:Number(form.cost),p_price:Number(form.price),p_stock:Number(form.stock)});if(e)throw e;await load();setForm(null);setMessage('Produto comercial salvo.')}catch(e){setError(e.message)}finally{setBusy(false)}};
 const applyBatch=async(action,items)=>{
  if(busy||!admin||!items.length)return
  const rows=items.filter(x=>['delete','reset'].includes(action)||Number(x.cost)>0)
  if(!rows.length)return setError('Nenhum produto com custo positivo.')
  const rate=Number(targetMargin)
  if(['margin','markup'].includes(action)&&(!targetMargin||rate<0||rate>1000||(action==='margin'&&rate>=100)))return setError('Meta inválida. Margem real deve ser inferior a 100%.')
  const msg=action==='delete'?'Excluir definitivamente '+rows.length+' produto(s) e o histórico de preços associado? Digite EXCLUIR para confirmar.':action==='reset'?'Zerar o preço de venda de '+rows.length+' produto(s)?':'Recalcular preços de '+rows.length+' produtos com custo positivo usando '+(action==='margin'?'margem real':'markup')+' de '+rate+'%?'
  if(action==='delete'?window.prompt(msg)!=='EXCLUIR':!window.confirm(msg))return
  setBusy(true);setError('');setMessage('')
  try{
   const {data,error}=await supabase.rpc('nexus_commercial_batch',{p_company:companyId,p_action:action,p_rate:['margin','markup'].includes(action)?rate:null,p_items:rows.map(({id,price,cost})=>({id,price,cost}))})
   if(error)throw error
   setPage(0);setForm(null);await load();setMessage(data+' produto(s) alterado(s).')
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 const exportCommercial=()=>{
  const escape=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const rows=[['Código','Produto','Categoria','Custo','Preço de Venda','Quantidade','Lucro Unitário','Margem (%)','Markup (%)'],...filtered.map(p=>[p.code,p.name,p.category,p.cost,p.price,p.stock,(Number(p.price)-Number(p.cost)).toFixed(2),margin(Number(p.price),Number(p.cost)).toFixed(2),markup(Number(p.price),Number(p.cost)).toFixed(2)])];
  const csv='\uFEFF'+rows.map(row=>row.map(escape).join(';')).join('\r\n');
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='hydra-analise-comercial.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const [group,setGroup]=useState(''),[status,setStatus]=useState(''),[period,setPeriod]=useState('30'),[hist,setHist]=useState('')
 const admin=['owner','admin'].includes(companyRole)
 const filtered=products.filter(p=>(!group||group===p.category)&&(!status||(status==='missing'?!(+p.price>0&&+p.cost>0):status==='loss'?+p.price>0&&+p.price<+p.cost:+p.price>0&&+p.cost>0&&margin(+p.price,+p.cost)<+targetMargin))).filter(p=>(p.code+' '+p.name+' '+p.category).toLowerCase().includes(query.toLowerCase()));
 const priced=products.filter(p=>Number(p.cost)>0&&Number(p.price)>0), totalCost=priced.reduce((s,p)=>s+Number(p.cost)*Number(p.stock),0),totalSales=priced.reduce((s,p)=>s+Number(p.price)*Number(p.stock),0),hasQuantity=priced.some(p=>Number(p.stock)>0);
 const tool=view.replace(/^commercial-/,'')
 const props={products,calculationMode:mode,companyId:companyId+":"+account,ready:!loading&&!error,view:tool,embedded:true}
 const Tool=({flows:FlowStudio,reports:ReportsView,alerts:AlertsView,intelligence:PriceIntelligence,fullprice:PlanningViews,abc:PlanningViews,purchases:PlanningViews,goals:PlanningViews,reportcompare:PlanningViews,matrix:PlanningViews,actions:PlanningViews,breakeven:FinancialPlanningViews,scenarios:FinancialPlanningViews})[tool]
 const market=<Market view={tool} companyId={companyId} products={products} admin={admin}/>
 if(['market','studio','evolution'].includes(tool))return <section className="space-y-4">{error&&<p role="alert">{error}</p>}{market}{tool==='studio'&&<NexusStudio companyId={companyId}/>}{tool==='evolution'&&<NexusCommercialEvolution companyId={companyId}/>}</section>
 if(Tool)return <section className="min-w-0 space-y-4">{market}{error?<p role="alert">{error}</p>:loading?<p>Carregando produtos comerciais…</p>:<Tool {...props}/>}</section>
 return <section className="space-y-5">{market}
 <div className="panel"><h2 className="text-xl font-semibold">{({analysis:'Análise Inteligente','commercial-import':'Importar Relatório Comercial','commercial-sim':'Simular Margem','commercial-compare':'Comparador de Produtos','commercial-history':'Histórico de Preços','commercial-planning':'Ponto de Equilíbrio e Cenários','commercial-bulk':'Reajuste em Massa'})[view]||'Análise Comercial'}</h2><p className="small mt-2">Módulo comercial independente do Controle de Estoque.</p></div>
 {error&&<p role="alert" className="text-red-300">{error}</p>}{message&&<p role="status" className="text-nexus-300">{message}</p>}
 {view==='commercial-import'&&<div className="panel"><h3 className="font-semibold mb-2">Importar relatório comercial XPERT</h3><p className="small mb-3">CSV com Código, Produto e Custo ou Preço de Venda. Categorias e quantidades são opcionais. Valores vazios preservam os já cadastrados. Confira a prévia antes de confirmar.</p><input className="field w-full" type="file" accept=".csv,text/csv" onChange={e=>readFile(e.target.files?.[0])}/>
 {preview&&<div className="mt-3 space-y-2"><p className="small">{fileName} · {preview.items.length} produtos · {preview.items.filter(p=>p.cost!==null).length} custos unitários · {preview.items.filter(p=>p.price!==null).length} preços unitários · {preview.items.reduce((s,p)=>s+Number(p.stock||0),0).toLocaleString('pt-BR')} quantidade total · {preview.errors.length} avisos</p><p className="small">O relatório XPERT informa custo e venda unitários. A seção LOJA tem prioridade; preços zerados são tratados como não informados.</p><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-sm"><thead><tr>{['Código','Produto','Qtd. relatório','Custo/un.','Venda/un.'].map(x=><th key={x} className="text-left p-2">{x}</th>)}</tr></thead><tbody>{(preview.items.filter(p=>p.price>0).length?preview.items.filter(p=>p.price>0).slice(0,5):preview.items.slice(0,5)).map(p=><tr key={p.code}><td className="p-2">{p.code}</td><td className="p-2">{p.name}</td><td className="p-2">{p.stock??'—'}</td><td className="p-2">{p.cost===null?'—':money(p.cost)}</td><td className="p-2">{p.price===null?'—':money(p.price)}</td></tr>)}</tbody></table></div>{preview.errors.length>0&&<details><summary>Ver avisos</summary>{preview.errors.slice(0,20).map((x,i)=><p className="small" key={i}>{x}</p>)}</details>}<button className="primary" disabled={busy} onClick={publish}>{busy?'Importando...':'Confirmar importação comercial'}</button></div>}
 </div>}
 {view==='analysis'&&<div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[['Produtos comerciais',products.length],['Custo (qtd. relatório)',hasQuantity?money(totalCost):'Sem quantidade'],['Venda (qtd. relatório)',hasQuantity?money(totalSales):'Sem quantidade'],['Lucro bruto estimado',hasQuantity?money(totalSales-totalCost):'Sem quantidade']].map(([label,value])=><div className="panel" key={label}><p className="small">{label}</p><p className="text-lg font-semibold mt-2">{value}</p></div>)}</div>}
 {view==='analysis'&&<div className="panel space-y-3">
 <div className="flex flex-wrap gap-3 items-end">
 <label>Categoria<select className="field" value={group} onChange={e=>{setGroup(e.target.value);setPage(0)}}><option value="">Todas</option>{[...new Set(products.map(p=>p.category).filter(Boolean))].sort().map(g=><option key={g}>{g}</option>)}</select></label>
 <label>Situação<select className="field" value={status} onChange={e=>{setStatus(e.target.value);setPage(0)}}><option value="">Todos</option><option value="missing">Dados incompletos</option><option value="loss">Prejuízo</option><option value="low">Margem real abaixo da meta</option></select></label>
 <label>Meta (%)<input className="field" type="number" value={targetMargin} onChange={e=>{setTargetMargin(e.target.value);setPage(0)}}/></label>
 <label>Projeção<select className="field" value={period} onChange={e=>setPeriod(e.target.value)}>{[['1','Dia'],['7','Semana'],['30','Mês'],['360','Ano']].map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 </div>
 <p>Lucro bruto projetado dos itens filtrados · {money(filtered.reduce((s,x)=>s+(+x.cost>0&&+x.price>0?(x.price-x.cost)*x.stock:0),0)*Number(period)/30)}</p>
 <p className="small">Estimativa com um giro a cada 30 dias e 12 giros por ano. Exclui itens sem preço ou custo positivo.</p>
 <div className="flex flex-wrap gap-3 mb-4"><input className="field flex-1 min-w-44" placeholder="Pesquisar produto comercial" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/><select className="field" value={mode} onChange={e=>setMode(e.target.value)}><option value="margin">Margem real</option><option value="markup">Markup</option></select><button className="primary" onClick={()=>setForm({...blank})}>Novo produto comercial</button><button className="secondary" onClick={exportCommercial} disabled={!filtered.length}>Exportar CSV</button>{admin&&<><button className="secondary" disabled={busy||!filtered.length} onClick={()=>applyBatch(mode,filtered)}>Aplicar {mode==='markup'?'markup':'margem'} aos filtrados</button><button className="secondary" disabled={busy||!filtered.length} onClick={()=>applyBatch('delete',filtered)}>Excluir filtrados</button></>}</div><p className="small mb-3">{filtered.length} produtos · Página {page+1} de {Math.max(1,Math.ceil(filtered.length/50))}</p><div className="overflow-x-auto" style={{width:"100%",maxWidth:"100%",minWidth:0,overflowX:"auto"}}><table className="w-full text-sm" style={{minWidth:980,tableLayout:"auto",wordBreak:"normal",overflowWrap:"normal"}}><thead><tr>{['Produto','Categoria','Qtd. relatório','Custo','Venda','Lucro/un.','Percentual','Ação'].map(x=><th key={x} className="text-left p-2 border-b border-[var(--nx-line)]" style={{whiteSpace:"nowrap",wordBreak:"normal"}}>{x}</th>)}</tr></thead><tbody>{filtered.slice(page*50,(page+1)*50).map(p=><tr key={p.id}><td className="p-2">{p.name}<div className="small">{p.code}</div></td><td className="p-2">{p.category||'—'}</td><td className="p-2" style={{whiteSpace:"nowrap",wordBreak:"normal",overflowWrap:"normal",fontVariantNumeric:"tabular-nums"}}>{Number(p.stock||0).toLocaleString('pt-BR')}</td><td className="p-2" style={{whiteSpace:"nowrap",wordBreak:"normal",overflowWrap:"normal",fontVariantNumeric:"tabular-nums"}}>{Number(p.cost)>0?money(p.cost):'—'}</td><td className="p-2" style={{whiteSpace:"nowrap",wordBreak:"normal",overflowWrap:"normal",fontVariantNumeric:"tabular-nums"}}>{Number(p.price)>0?money(p.price):'Não informado'}</td><td className="p-2" style={{whiteSpace:"nowrap",wordBreak:"normal",overflowWrap:"normal",fontVariantNumeric:"tabular-nums"}}>{Number(p.price)>0&&Number(p.cost)>0?money(p.price-p.cost):'—'}</td><td className="p-2" style={{whiteSpace:"nowrap",wordBreak:"normal",overflowWrap:"normal",fontVariantNumeric:"tabular-nums"}}>{Number(p.price)>0&&Number(p.cost)>0?(mode==='margin'?margin(p.price,p.cost):markup(p.price,p.cost)).toFixed(2)+'%':'—'}</td><td className="p-2" style={{minWidth:90,whiteSpace:"nowrap"}}><button className="secondary whitespace-nowrap" style={{whiteSpace:"nowrap",wordBreak:"normal"}} onClick={()=>setForm({id:p.id,code:p.code,name:p.name,category:p.category,cost:String(p.cost),price:String(p.price),stock:String(p.stock)})}>Editar</button>{admin&&<button className="secondary" disabled={busy} onClick={()=>applyBatch('delete',[p])}>Excluir</button>}</td></tr>)}</tbody></table></div>{!filtered.length&&!loading&&<p className="small mt-3">Nenhum produto comercial. Importe seu relatório de margem e lucro.</p>}<div className="flex gap-2 mt-3"><button className="secondary" disabled={page===0} onClick={()=>setPage(x=>x-1)}>Anterior</button><button className="secondary" disabled={(page+1)*50>=filtered.length} onClick={()=>setPage(x=>x+1)}>Próxima</button></div></div>}
 {view==='commercial-sim'&&<div className="panel max-w-2xl"><h3 className="font-semibold mb-3">Simulador de margem</h3><div className="grid grid-cols-2 gap-3">{[['cost','Custo (R$)'],['price','Preço de venda (R$)']].map(([key,label])=><label key={key} className="text-sm">{label}<input type="number" min="0" step="0.01" className="field mt-1" value={sim[key]} onChange={e=>setSim(x=>({...x,[key]:e.target.value}))}/></label>)}</div><div className="grid grid-cols-2 gap-3 mt-4">{[['Lucro bruto',money(Number(sim.price)-Number(sim.cost))],['Margem real',margin(Number(sim.price),Number(sim.cost)).toFixed(2)+'%'],['Markup',markup(Number(sim.price),Number(sim.cost)).toFixed(2)+'%']].map(([k,v])=><div key={k} className="border border-[var(--nx-line)] rounded-lg p-3"><div className="small">{k}</div><div className="font-semibold">{v}</div></div>)}</div><div className="mt-4 border-t border-[var(--nx-line)] pt-4"><label className="text-sm">Margem desejada (%)<input className="field mt-1" type="number" min="0" max="99.99" step="0.01" value={targetMargin} onChange={e=>setTargetMargin(e.target.value)}/></label><p className="mt-3">Preço sugerido para essa margem: <strong>{Number(targetMargin)>=0&&Number(targetMargin)<100&&targetMargin!==''?money(Number(sim.cost)/(1-Number(targetMargin)/100)):'Informe uma margem entre 0% e 99,99%'}</strong></p><p className="small mt-1">Cálculo baseado na margem bruta sobre o preço de venda, sem impostos ou despesas adicionais.</p></div><p className="small mt-3">Simulação não altera os preços salvos.</p></div>}
 {view==='commercial-compare'&&<div className="panel"><h3 className="font-semibold mb-3">Comparador de produtos</h3><div className="grid md:grid-cols-2 gap-3">{[0,1].map(i=><div key={i}><select className="field w-full" value={compare[i]} onChange={e=>setCompare(x=>x.map((v,j)=>i===j?e.target.value:v))}><option value="">Escolha um produto</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>{products.filter(p=>p.id===compare[i]).map(p=><div key={p.id} className="mt-3 space-y-2"><p>Preço: {money(p.price)}</p><p>Custo: {money(p.cost)}</p><p>Lucro: {money(p.price-p.cost)}</p><p>Margem real: {margin(p.price,p.cost).toFixed(2)}%</p></div>)}</div>)}</div></div>}
 {view==='commercial-planning'&&<NexusCommercialPlanning products={products}/>}
 {view==='commercial-bulk'&&<NexusCommercialBulk companyId={companyId} products={products} onSaved={load}/>}
 {view==='commercial-history'&&<div className="panel"><h3 className="font-semibold mb-3">Histórico de alterações de preço</h3><input className="field" placeholder="Filtrar histórico por produto ou código" value={hist} onChange={e=>setHist(e.target.value)}/><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-sm"><thead><tr>{['Data','Produto','Preço anterior','Novo preço'].map(x=><th className="p-2 text-left border-b border-[var(--nx-line)]" key={x}>{x}</th>)}</tr></thead><tbody>{history.filter(h=>!hist||products.some(p=>p.id===h.product_id&&(p.code+" "+p.name).toLowerCase().includes(hist.toLowerCase()))).map(h=><tr key={h.id}><td className="p-2">{new Date(h.changed_at).toLocaleString('pt-BR')}</td><td className="p-2">{products.find(p=>p.id===h.product_id)?.name||h.product_id}</td><td className="p-2">{money(h.old_price)}</td><td className="p-2">{money(h.new_price)}</td></tr>)}</tbody></table></div></div>}
 {!loading&&!error&&view==='commercial-sim'&&<details className="panel"><summary className="cursor-pointer font-semibold mb-3">Simular a partir do catálogo</summary><MarginSimulator {...props}/></details>}
 {!loading&&!error&&view==='commercial-compare'&&<details className="panel"><summary className="cursor-pointer font-semibold mb-3">Comparação detalhada</summary><ProductCompareView {...props}/></details>}
 {!loading&&!error&&view==='commercial-bulk'&&<details className="panel"><summary className="cursor-pointer font-semibold mb-3">Simular e exportar reajustes</summary><BulkRepriceView {...props}/></details>}
 {form&&<div className="panel max-w-2xl"><h3 className="font-semibold mb-3">{form.id?'Editar produto comercial':'Novo produto comercial'}</h3><form onSubmit={save} className="grid md:grid-cols-2 gap-3">{[['code','Código'],['name','Nome'],['category','Categoria'],['cost','Custo'],['price','Preço de venda'],['stock','Quantidade comercial']].map(([key,label])=><label key={key} className="text-sm">{label}<input required={key!=='category'} className="field mt-1" type={['cost','price','stock'].includes(key)?'number':'text'} min={['cost','price','stock'].includes(key)?0:undefined} step={key==='stock'?'0.001':['cost','price'].includes(key)?'0.01':undefined} value={form[key]} onChange={e=>setForm(x=>({...x,[key]:e.target.value}))}/></label>)}<fieldset className="md:col-span-2 flex flex-wrap items-end gap-2">
 <label>Calcular por<select className="field" value={mode} onChange={e=>setMode(e.target.value)}><option value="margin">Margem real</option><option value="markup">Markup</option></select></label>
 <label>Meta (%)<input className="field" type="number" step="any" value={targetMargin} onChange={e=>setTargetMargin(e.target.value)}/></label>
 <button type="button" className="secondary" disabled={!(Number(form.cost)>0)||!targetMargin||Number(targetMargin)<0||(mode==='margin'&&Number(targetMargin)>=100)} onClick={()=>setForm(x=>({...x,price:(mode==='margin'?Number(x.cost)/(1-Number(targetMargin)/100):Number(x.cost)*(1+Number(targetMargin)/100)).toFixed(2)}))}>Calcular preço</button></fieldset>
 <div className="md:col-span-2 flex gap-2">{admin&&form.id&&<button type="button" className="secondary" disabled={busy} onClick={()=>applyBatch('reset',products.filter(x=>x.id===form.id))}>Zerar preço</button>}<button disabled={busy} className="primary">{busy?'Salvando...':'Salvar produto'}</button><button type="button" className="secondary" onClick={()=>setForm(null)}>Cancelar</button></div></form></div>}
 </section>;
}
