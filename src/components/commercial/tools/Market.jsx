import WebPrices from './WebPrices'
import {validGTIN} from './gtin'
import BrazilMap from './BrazilMap'
import {useEffect,useMemo,useState} from 'react'
import Papa from 'papaparse'
import {supabase} from '../../../lib/supabase'
import {regions,evaluate,norm,median,priceHistory} from './market'
import {brl,percent} from './commerce'
import {exportXlsx} from './exportCommerce'
const options=a=>[...new Set(a.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(v=><option key={v}>{v}</option>)
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Campo_Grande'}).format(new Date())
const empty={region:'',uf:'',district:'',city:'',days:30,channel:''}
function context(view,x,target){
 const {p,ref,gap,margin,lo,hi,rows}=x
 const cost=+p.cost,price=+p.price,qty=+p.stock
 const delta=price>0?brl((ref-price)*qty):'Sem preço interno'
 const floor=cost>0?cost/(1-target/100):null
 const max=ref*(1-target/100)
 const text={
 analysis:'Diferença por unidade até a mediana · '+(price>0?brl(ref-price):'—'),
 import:'Código XPERT '+p.code+' · '+rows.length+' fontes na seleção',
 sim:'Preço para atingir a meta · '+(floor?brl(floor):'Informe o custo'),
 compare:'Amplitude entre os extremos · '+brl(hi-lo),
 history:'Última coleta · '+rows.map(r=>r.observed).sort().pop().split('-').reverse().join('/'),
 evolution:'Desvio em relação à mediana · '+percent(gap),
 planning:'Lucro bruto unitário na mediana · '+(cost?brl(ref-cost):'—'),
 bulk:'Variação de receita na quantidade do relatório se igualar a mediana · '+delta,
 reports:'Receita potencial na mediana · '+brl(ref*qty),
 alerts:margin!=null&&margin<target?'A mediana não cobre a margem alvo. Confira o custo antes de reduzir.':'Diferença entre maior e menor preço · '+brl(hi-lo),
 intelligence:floor?floor>ref?'A meta exige '+brl(floor-ref)+' acima da mediana.':'A mediana comporta a margem alvo.':'Custo ausente',
 fullprice:'Custo máximo na mediana antes de taxas · '+brl(max),
 abc:'Capital na quantidade do relatório · '+brl(qty*cost),
 purchases:'Custo máximo de compra para atingir a meta · '+brl(max),
 goals:'Distância da meta na mediana · '+(margin==null?'—':(margin-target).toFixed(1)+' p.p.'),
 reportcompare:'Referências externas distintas · '+new Set(rows.map(r=>r.city+r.uf)).size+' município(s)',
 matrix:'Posição · '+(gap==null?'sem preço':gap>0?'acima':gap<0?'abaixo':'na mediana')+' · '+(margin==null?'sem custo':margin>=target?'meta viável':'meta não atingida')+' na referência',
 actions:cost>max?'Prioridade · negociar o custo em '+brl(cost-max)+' por unidade.':'Confira o preço local e o canal antes de alterar.',
 breakeven:'Contribuição antes de despesas variáveis · '+(cost?brl(ref-cost):'—'),
 scenarios:'Variação estimada na quantidade do relatório · '+delta,
 flows:'Para testar no fluxo, simule a variação de '+(price>0?percent((ref/price-1)*100):'preço após cadastrar a venda'),
 studio:'Fontes para monitorar · '+rows.length+' · faixa '+brl(lo)+' a '+brl(hi)
 }
 return text[view]||text.analysis
}
export default function Market({companyId,products,view,admin}){
 const [inventory,setInventory]=useState({})
 const [scope,setScope]=useState('all'),[batch,setBatch]=useState([]),[notice,tell]=useState('')
 const [auto,setAuto]=useState([]),[autoSearch,setAutoSearch]=useState(''),[autoError,setAutoError]=useState(false)
 const main=view==='market'
 const [mapMode,setMapMode]=useState(false)
 const [open,setOpen]=useState(main),[geo,setGeo]=useState([]),[rawQuotes,setQuotes]=useState([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[revision,reload]=useState(0)
 const [filter,set]=useState(empty),[query,search]=useState(''),[id,pick]=useState(''),[target,setTarget]=useState(30),[draft,edit]=useState({uf:'MS',city:'',district:'',source:'',price:'',observed:today()}),[pending,stage]=useState([])
 useEffect(()=>{if(!open)return;let live=true
 fetch('/api/commercial-geography').then(r=>r.json()).then(a=>{if(live&&Array.isArray(a))setGeo(a)}).catch(()=>{})
 let fetching=false
 async function load(){
  if(fetching)return
  fetching=true
  if(main){
   supabase.rpc('hydra_auto_prices',{p_company:companyId}).then(({data,error})=>{
    if(live){setAutoError(!!error);setAuto(error?[]:data||[])}
   },()=>{if(live){setAutoError(true);setAuto([])}})
  }
  setBusy(true);setError('')
  try{const all=[]
   const items=[]
   for(let start=0;;start+=500){
    const {data,error}=await supabase.rpc('nexus_radar_inventory',{p_company:companyId}).order('product_id').range(start,start+499)
    if(!live)return
    if(error){setError('Não foi possível carregar os vínculos do radar.');break}
    items.push(...data)
    if(data.length<500)break
   }
   if(live)setInventory(Object.fromEntries(items.map(r=>[r.product_id,r])))
   for(let i=0;;i+=500){
    const {data,error}=await supabase.from('nexus_market_quotes').select('*').eq('company_id',companyId).gte('observed',new Date(Date.parse(today())-(filter.days-1)*86400000).toISOString().slice(0,10)).order('id').range(i,i+499)
    if(error)throw error
    if(!live)return
    all.push(...data);if(data.length<500)break
   }
   if(main&&companyId==='b98f52e6-6720-4c8e-8ff4-47b16f86aa27'){
    const rows=[]
    try{
     for(let i=0;;i+=500){
      const {data,error}=await supabase.rpc('hydra_regional_prices',{p_company:companyId}).order('product_id').order('source').range(i,i+499)
      if(!live)return
      if(error)throw error
      rows.push(...data)
      if(data.length<500)break
     }
     for(const r of rows)all.push({...r,id:'regional-'+r.product_id+r.source,regional:true})
    }catch{if(live)setError('Preços por CEP indisponíveis. As outras fontes continuam disponíveis.')}
   }
   if(live)setQuotes(all)
  }catch(e){if(live)setError(e.message)}finally{fetching=false;if(live)setBusy(false)}
 }
 load()
 const refresh=()=>{if(main&&!document.hidden)load()}
 const timer=main?setInterval(refresh,180000):null
 if(main)document.addEventListener('visibilitychange',refresh)
 return()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
 },[open,revision,companyId,filter.days])
 const quotes=useMemo(()=>{
  const districts=new Map(geo.map(([uf,city,d])=>[uf+norm(city),d]))
  return rawQuotes.map(q=>q.regional?{...q,district:districts.get(q.uf+norm(q.city))||''}:q)
 },[rawQuotes,geo])
 const online=quotes.filter(q=>q.regional)
 const offers=auto.filter(a=>norm(autoSearch).split(/\s+/).every(term=>norm(a.title).includes(term)))
 const states=filter.region?regions[filter.region].split(' '):Object.values(regions).join(' ').split(' ')
 const places=useMemo(()=>[...geo,...quotes.map(q=>[q.uf,q.city,q.district])],[geo,quotes])
 const area=places.filter(([uf])=>filter.uf?uf===filter.uf:states.includes(uf))
 const geography=(label,k,index,rows)=><label className="min-w-0 text-sm">{label}<select className="field w-full mt-1" value={filter[k]?filter[k]+' / '+filter.uf:''} onChange={e=>{const value=e.target.value;set({...filter,uf:value?value.slice(-2):filter.uf,[k]:value.slice(0,-5),...(k==='district'?{city:''}:{})});if(mapMode&&product)pick(product.id);else pick('')}}><option value="">Todos</option>{options(rows.filter(r=>r[index]).map(r=>r[index]+' / '+r[0]))}</select></label>
 const stats=useMemo(()=>evaluate(quotes,products,{...filter,asOf:today()}),[quotes,products,filter])
 const covered=new Set(stats.map(x=>x.p.id))
 const linked=Object.values(inventory).filter(x=>x.ean)
 const eligible=products.filter(p=>inventory[p.id])
 const missing=eligible.filter(p=>!inventory[p.id].ean)
 const match=p=>(scope==='all'||scope==='price'&&covered.has(p.id)||scope==='linked'&&inventory[p.id]?.ean||scope==='pending'&&inventory[p.id]&&!inventory[p.id].ean)&&norm(query).split(/\s+/).every(t=>norm(p.code+' '+p.name+' '+(inventory[p.id]?.ean||'')).includes(t))
 const list=stats.filter(x=>match(x.p))
 const product=products.find(p=>p.id===id&&match(p))||list[0]?.p||products.find(match)
 const binding=inventory[product?.id]
 async function bind(rows){
  setError('');tell('')
  if(!rows.length||rows.some(x=>!validGTIN(x.ean)))return setError('Confira os dígitos dos códigos de barras.')
  if(!window.confirm('Confirmar '+rows.length+' vínculo(s)? Confira produto, marca e tamanho. Os vínculos informados substituem os anteriores.'))return
  setBusy(true)
  try{
   const {error}=await supabase.rpc('nexus_radar_bind',{p_company:companyId,p_items:rows})
   if(error)throw error
   tell('Vínculos salvos. A fila de consultas é automática.');setBatch([]);reload(v=>v+1)
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function importCodes(file){
  setBatch([]);setError('');tell('')
  if(!file)return
  try{
   if(file.size>1500000)throw Error('Arquivo acima de 1,5 MB.')
   const parsed=Papa.parse(await file.text(),{header:true,skipEmptyLines:'greedy',transformHeader:norm})
   const rows=parsed.data.map(r=>({code:r.codigo?.trim(),ean:r.ean?.trim()})).filter(r=>r.ean)
   if(parsed.errors.length||!rows.length||rows.length>3000)throw Error('Use as colunas codigo e ean, com até 3.000 vínculos.')
   const codes=new Set(eligible.map(x=>x.code))
   for(const row of rows)if(!codes.has(row.code)||!validGTIN(row.ean))throw Error('Confira o produto e o EAN de '+(row.code||'código ausente'))
   if(['code','ean'].some(k=>new Set(rows.map(x=>x[k])).size!==rows.length))throw Error('Há códigos repetidos no arquivo.')
   setBatch(rows)
  }catch(e){setError(e.message)}
 }
 const national=useMemo(()=>mapMode&&product?evaluate(quotes.filter(q=>q.product_id===product.id),[product],{days:filter.days,channel:filter.channel,asOf:today()})[0]?.rows||[]:[],[mapMode,quotes,product,filter.days,filter.channel])
 const timeline=useMemo(()=>priceHistory(quotes,product,{...filter,asOf:today()}),[quotes,product,filter])

 const current=stats.find(x=>x.p.id===product?.id)
 const local=places.filter(r=>r[0]===draft.uf)
 function parse(v){
  const item=products.find(p=>p.code===String(v.codigo).trim())
  const price=Number(String(v.preco).replace(',','.'))
  const uf=v.uf?.trim().toUpperCase(),city=v.municipio?.trim(),district=v.comarca?.trim()||places.find(r=>r[0]===uf&&norm(r[1])===norm(city)&&r[2])?.[2]
  if(!item||!Object.values(regions).join(' ').split(' ').includes(uf)||!city||!district||!v.fonte?.trim()||!Number.isFinite(price)||price<.01||!/^\d{4}-\d{2}-\d{2}$/.test(v.data)||v.data>today()||!Number.isFinite(Date.parse(v.data)))throw Error('Revise o código, localidade, fonte, data e preço da cotação.')
  return {company_id:companyId,product_id:item.id,uf,city,district,price,source:v.fonte.trim(),observed:v.data}
 }
 async function save(data,remove=false){
  setBusy(true);setError('')
  try{
   const table=supabase.from('nexus_market_quotes')
   const {error}=await (remove?table.delete().eq('company_id',companyId).eq('id',data):table.insert(data))
   if(error)throw error
   stage([]);edit({...draft,price:''});reload(v=>v+1)
  }catch(e){setError(e.code==='23505'?'Cotação repetida para o mesmo produto, município, fonte e dia. Nenhum item do lote foi salvo.':e.message)}finally{setBusy(false)}
 }
 const select=(label,k,items,reset={})=><label className="min-w-0 text-sm">{label}<select className="field w-full mt-1" value={filter[k]} onChange={e=>{set({...filter,...reset,[k]:e.target.value});if(mapMode&&product)pick(product.id);else pick('')}}><option value="">Todos</option>{options(items)}</select></label>
 return <section className="panel space-y-3 min-w-0">
 <button className="flex w-full flex-wrap justify-between gap-2 text-left font-semibold" onClick={()=>setOpen(!open)} aria-expanded={open}>Preços por comarca e região <span className="text-sm text-[var(--nx-shine)]">{open?'Recolher':'Comparar preços'}</span></button>
 {open&&<>
 {main&&<div className="flex flex-wrap items-center justify-between gap-3">
 <div><h3 className="font-semibold">Radar nacional de preços</h3><p className="small">Cardápios às 07h10 de MS · Ofertas unitárias da Casa Santa Luzia em lotes ao longo do dia e dados de <a href="https://prices.openfoodfacts.org/" className="underline">Open Prices</a> (ODbL) por código de barras. ● indica produto com cotação.</p></div>
 <button type="button" disabled={busy} className="secondary" onClick={()=>reload(v=>v+1)}>Recarregar dados</button></div>}
 {main&&<details className="panel" key={companyId}>
 <summary className="cursor-pointer font-semibold">Lubrificantes e aditivos · AutoZ · {autoError?'Consulta indisponível':auto.length+' ofertas online'}</summary>
 <p className="small mt-2">Coleta a cada 6 horas. O painel consulta os dados a cada 3 minutos. Ofertas online sem frete, fora dos filtros geográficos e da mediana regional. Confira embalagem e quantidade.</p>
 <input type="search" aria-label="Buscar ofertas automotivas" className="field w-full my-3" placeholder="Buscar por marca, aditivo, 15W40…" value={autoSearch} onChange={e=>setAutoSearch(e.target.value)}/>
 <div className="max-h-80 overflow-auto">{offers.map(a=><div key={a.sku} className="flex items-center justify-between gap-3 border-b border-[var(--nx-line)] py-2 text-sm">
 <div><a href={'https://www.autoz.com.br/'+encodeURIComponent(a.slug)+'/p'} target="_blank" rel="noopener noreferrer" className="underline">{a.title}</a><div className="small">Consultado em {new Date(a.seen).toLocaleString('pt-BR')}</div></div>
 <strong className="whitespace-nowrap">{brl(+a.price)}</strong></div>)}
 {!offers.length&&<p>{autoError?'Falha na consulta. Tente recarregar.':'Nenhuma oferta encontrada.'}</p>}</div>
 </details>}
 {main&&<div className="space-y-3">
 <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">{[['all','Catálogo',products.length],['price','Com preço no recorte',covered.size],['linked','Com EAN',linked.length],['pending','Vincular EAN',missing.length]].map(([k,label,count])=><button type="button" key={k} aria-pressed={scope===k} className="p-3 text-left border rounded-xl bg-[var(--nx-field)]" style={{borderColor:scope===k?'var(--nx-shine)':'var(--nx-line)'}} onClick={()=>{setScope(k);pick('');search('')}}><div className="small">{label}</div><strong className="text-xl">{count}</strong></button>)}</div>
 <p className="small">{eligible.length} itens elegíveis · {linked.filter(x=>x.last_check).length} EANs consultados na loja. A consulta pode retornar sem oferta. Itens sem EAN ainda podem ter correspondência pelo nome e volume.</p>
 {online.length>0&&<p className="small">Brasil · {new Set(online.map(q=>q.product_id)).size} produtos com {online.length} ofertas online em {new Set(online.map(q=>q.uf+q.city)).size} municípios. Última consulta com oferta em {new Date(Math.max(...online.map(q=>Date.parse(q.checked)))).toLocaleString('pt-BR')}. Preços sem frete para entrega ou retirada no CEP consultado. A disponibilidade pode mudar.</p>}
 {admin&&<details><summary className="cursor-pointer">Vincular códigos de barras em lote</summary>
 <p className="small my-2">Preencha o EAN como texto. Linhas em branco são ignoradas. O vínculo não altera custo, preço nem estoque.</p>
 <button className="secondary" type="button" onClick={()=>{
 const url=URL.createObjectURL(new Blob(['\uFEFF'+Papa.unparse(missing.map(p=>({codigo:p.code,produto:p.name,ean:''})),{delimiter:';',escapeFormulae:true})],{type:'text/csv'}))
 const a=document.createElement('a');a.href=url;a.download='pendencias-ean.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }} disabled={!missing.length}>Baixar pendências CSV</button>
 <input className="max-w-full" type="file" accept=".csv" onChange={e=>importCodes(e.target.files?.[0])}/>
 {!!batch.length&&<button className="primary" disabled={busy} onClick={()=>bind(batch)}>Confirmar {batch.length} vínculos</button>}</details>}
 {notice&&<p role="status">{notice}</p>}
 </div>}
 <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
 {select('Região','region',Object.keys(regions),{uf:'',district:'',city:''})}
 {select('Estado','uf',states,{district:'',city:''})}
 {geography('Comarca','district',2,area)}
 {geography('Município','city',1,area.filter(r=>!filter.district||norm(r[2])===norm(filter.district)))}
 <input className="field" aria-label="Pesquisar produto" placeholder="Nome, código ou EAN" value={query} onChange={e=>{search(e.target.value);pick('')}}/>
 <select className="field" aria-label="Produto" value={product?.id||''} onChange={e=>pick(e.target.value)}><option value="">Selecione</option>{products.filter(match).sort((a,b)=>Number(covered.has(b.id))-Number(covered.has(a.id))).map(p=><option key={p.id} value={p.id}>{covered.has(p.id)?"● ":""}{p.code} · {p.name}</option>)}</select>
 <select className="field" aria-label="Período" value={filter.days} onChange={e=>set({...filter,days:Number(e.target.value)})}>{[7,30,90,365].map(n=><option key={n} value={n}>Últimos {n} dias</option>)}</select>
 <select className="field" aria-label="Canal" value={filter.channel} onChange={e=>set({...filter,channel:e.target.value})}><option value="">Todos os canais</option><option value="regional">Online por CEP</option><option value="menu">Cardápios</option><option value="other">Outras fontes</option></select>
 </div>
 <p className="small">Brasil · {geo.length} municípios na base geográfica · {stats.length} produtos com preços no recorte. As cotações podem cobrir apenas parte das localidades. <button className="underline" onClick={()=>{set(empty);pick('');search('');setScope('all')}}>Limpar filtros</button></p>
 <div className="flex gap-2" role="group" aria-label="Visualização dos preços">{['Tabela','Mapa do Brasil'].map((name,i)=><button key={name} aria-pressed={mapMode===!!i} className={mapMode===!!i?'primary':'secondary'} onClick={()=>{if(product)pick(product.id);setMapMode(!!i)}}>{name}</button>)}</div>
 {mapMode&&!busy&&<BrazilMap national={national} product={product} filter={filter} rows={current?.rows||[]} onArea={(uf,region)=>{if(product)pick(product.id);set({...filter,uf,region,district:'',city:''})}}/>}
 {main&&product&&<WebPrices key={companyId+product.id} companyId={companyId} product={product} ean={binding?.ean}/>}
 {main&&binding&&<div className="rounded-xl p-3 bg-[var(--nx-field)] space-y-2" key={product.id}>
 <strong>{product.name}</strong>
 <p className="small">{binding.ean?'EAN '+binding.ean+' · '+binding.origin:'Sem código de barras confirmado'} · {binding.last_check?new Date(binding.last_check).toLocaleString('pt-BR')+' · '+(binding.status||'Consultando'):binding.ean?'Na fila de consulta':'Verifique o código da embalagem'}</p>
 {admin&&<details><summary className="cursor-pointer">{binding.ean?'Revisar vínculo':'Vincular EAN'}</summary>
 <form className="flex flex-wrap gap-2 mt-2" onSubmit={e=>{e.preventDefault();bind([{code:product.code,ean:e.currentTarget.elements.gtin.value.trim()}])}}><input name="gtin" required inputMode="numeric" className="field" placeholder="Código da embalagem"/><button className="secondary" disabled={busy}>Salvar vínculo</button></form></details>}</div>}
 {busy?<p>Carregando…</p>:current?<article className="space-y-3">
 <strong>{current.p.name}</strong>
 <p className="small">Última observação em {timeline[0]?.date.split('-').reverse().join('/')}</p>
 <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">{[['Preço HYDRA',+product.price>0?brl(product.price):'—'],['Mediana observada',brl(current.ref)],['HYDRA × mediana',percent(current.gap)],['Margem na mediana',percent(current.margin)]].map(([k,v])=><div key={k} className="rounded-xl p-3 bg-[var(--nx-field)]"><p className="small">{k}</p><strong className="text-lg">{v}</strong></div>)}</div>
 <label className="text-sm">Meta de margem (%) <input className="field" style={{width:92}} type="number" min="0" max="99" value={target} onChange={e=>setTarget(Math.min(99,Math.max(0,+e.target.value)))}/></label>
 <p>{context(view,current,target)}</p>
 <details className="rounded-lg border border-[var(--nx-line)] p-3"><summary className="cursor-pointer font-semibold">Histórico regional · {timeline.length} dia(s) com preços</summary>
 <p className="small my-2">Mediana das observações de cada dia. A composição das fontes pode mudar. Dias sem dados ficam fora do gráfico.</p>
 <div className="max-h-64 overflow-auto">{timeline.map(t=><div className="flex gap-3 items-center text-sm py-1" key={t.date}><span>{t.date.split('-').reverse().join('/')}</span><div className="flex-1"><div className="bg-[var(--nx-shine)] rounded-full h-2" style={{width:t.ref/Math.max(...timeline.map(x=>x.ref))*100+'%'}}/></div><strong>{brl(t.ref)}</strong><span>({t.count})</span></div>)}</div></details>
 <p className="small">{current.rows.length} cotação(ões) · Último valor por fonte e município. {current.rows.length<3?'Amostra pequena. ':''}Cardápios podem incluir custos de entrega e serviço. Compare a mesma embalagem.</p>
 <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{[...new Set(current.rows.map(q=>q.district+' / '+q.uf))].map(key=>{
 const sample=current.rows.filter(q=>q.district+' / '+q.uf===key)
 const mid=median(sample.map(r=>+r.price))
 return <div key={key} className="rounded-lg border border-[var(--nx-line)] p-3"><strong>{key}</strong><p>Mediana {brl(mid)} · {sample.length} fonte(s)</p><p className="small">HYDRA × comarca {+product.price>0?percent((product.price/mid-1)*100):'—'}</p></div>
 })}</div>
 <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Município','Comarca','Fonte','Consulta','Preço','HYDRA × fonte',''].map(x=><th key={x} className="p-2">{x}</th>)}</tr></thead><tbody>{current.rows.slice().sort((a,b)=>a.price-b.price).map(q=>{
 const url=q.source.match(/https?:\/\/\S+/i)?.[0]
 return <tr key={q.id} className="border-t border-[var(--nx-line)]">{[q.city+' / '+q.uf,q.district,url?<a className="underline" href={url} target="_blank" rel="noopener noreferrer">{q.source.replace(url,'').trim()||url}{q.regional&&<small className="block">{q.title}</small>}</a>:q.source,q.observed.split('-').reverse().join('/'),brl(q.price),+product.price>0?percent((product.price/q.price-1)*100):'—'].map((v,i)=><td key={i} className="p-2">{v}</td>)}<td>{admin&&!q.regional&&!q.source.includes("cardápio automático")&&!q.source.startsWith("Open Prices")&&<button disabled={busy} onClick={()=>window.confirm('Excluir somente esta cotação externa?')&&save(q.id,true)}>Excluir</button>}</td></tr>
 })}</tbody></table></div>
 </article>:<p>Sem cotação para este produto nos filtros selecionados. Nenhum preço foi estimado.</p>}
 {list.length>0&&<details open={main}><summary className="cursor-pointer">Comparativo de produtos ({list.length})</summary><div className="max-h-72 overflow-auto">{list.map(x=><button key={x.p.id} className="w-full flex flex-wrap justify-between gap-2 text-left py-2 border-b border-[var(--nx-line)]" onClick={()=>pick(x.p.id)}><span>{x.p.name}</span><span>{brl(x.lo)} a {brl(x.hi)} · {percent(x.gap)} · {x.rows.length} fontes</span></button>)}</div>
 <button className="secondary mt-2" onClick={()=>exportXlsx('precos-regionais.xlsx',['Código','Produto','HYDRA','Mediana','Diferença %','UF','Comarca','Cidade','Fonte','Data','Preço'],list.flatMap(x=>x.rows.map(r=>[x.p.code,x.p.name,x.p.price,x.ref,x.gap??'',r.uf,r.district,r.city,r.source,r.observed,r.price])))}>Exportar comparação</button></details>}
 {admin&&<details><summary className="cursor-pointer">Registrar cotação ou importar CSV</summary>
 <p className="small my-3">Registre o preço de uma unidade comercial de {product?.name}. Para delivery, inclua “cardápio” na fonte. O preço interno não muda.</p>
 <form className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" onSubmit={e=>{e.preventDefault();try{save([parse({codigo:product?.code,uf:draft.uf,municipio:draft.city,comarca:draft.district,fonte:draft.source,data:draft.observed,preco:draft.price})])}catch(e){setError(e.message)}}}>
 <select className="field" aria-label="UF da cotação" value={draft.uf} onChange={e=>edit({...draft,uf:e.target.value,city:'',district:''})}>{options(Object.values(regions).join(' ').split(' '))}</select>
 <datalist id={'cities-'+view}>{options(local.map(r=>r[1]))}</datalist>
 {Object.entries({city:'Município',district:'Comarca',source:'Estabelecimento / fonte',observed:'Data',price:'Preço (R$)'}).map(([k,label])=><label key={k}>{label}<input required className="field w-full" list={k==='city'?'cities-'+view:undefined} type={k==='observed'?'date':k==='price'?'number':'text'} step={k==='price'?'.01':undefined} min={k==='price'?'.01':undefined} max={k==='observed'?today():undefined} value={draft[k]} onChange={e=>{const v=e.target.value;edit({...draft,[k]:v,...(k==='city'?{district:local.find(r=>norm(r[1])===norm(v)&&r[2])?.[2]||''}:{})})}}/></label>)}
 <button disabled={busy||!product} className="primary">Salvar cotação</button>
 </form>
 <p className="small my-2">CSV de até 500 linhas · data AAAA-MM-DD · <a download="modelo-cotacoes.csv" className="underline" href="data:text/csv;charset=utf-8,codigo%3Buf%3Bmunicipio%3Bcomarca%3Bfonte%3Bdata%3Bpreco%0A">Baixar modelo</a></p>
 <input type="file" accept=".csv" className="max-w-full" onChange={async e=>{stage([]);setError('');const file=e.target.files[0];if(!file)return;try{if(file.size>1000000)throw Error('Limite de 1 MB.');const r=Papa.parse(await file.text(),{header:true,skipEmptyLines:'greedy',transformHeader:norm});if(r.errors.length||!r.data.length||r.data.length>500)throw Error('Confira o formato e o número de linhas.');stage(r.data.map((v,i)=>{try{return parse(v)}catch(err){throw Error('Linha '+(i+2)+' · '+err.message)}}))}catch(err){setError(err.message)}}}/>
 {!!pending.length&&<button className="secondary" disabled={busy} onClick={()=>save(pending)}>Importar {pending.length} cotações</button>}
 </details>}
 {error&&<p role="alert">{error}</p>}
 <p className="small">Municípios do IBGE e comarcas de <a className="underline" href="https://smargiassi.com.br/dados/mapa-prisional/" target="_blank" rel="noreferrer">Felipe Mendes Smargiassi</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · nomes normalizados. Cobertura parcial. {geo.length===0?'Exibindo apenas locais com cotações.':''}</p>
 </>}
 </section>
}
