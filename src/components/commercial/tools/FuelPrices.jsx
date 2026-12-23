import BrandedFuels from './BrandedFuels'
import {cityKey,nearby} from '../../../lib/nearby.mjs'
import {useEffect,useState,useMemo} from 'react'
import {supabase} from '../../../lib/supabase'
import BrazilMap from './BrazilMap'
import {norm,regions,median} from './market'
import {brl} from './commerce'

const names={'GASOLINA COMUM':'Gasolina comum','GASOLINA ADITIVADA':'Gasolina aditivada','ETANOL HIDRATADO':'Etanol hidratado','OLEO DIESEL':'Diesel S500','OLEO DIESEL S10':'Diesel S10',GNV:'GNV'}
const date=s=>s.split('-').reverse().join('/')
const unique=list=>[...new Set(list.filter(Boolean))].sort()
const regionFor=uf=>Object.keys(regions).find(r=>regions[r].split(' ').includes(uf))
const category=title=>/aditiv/.test(norm(title))?'Aditivos':/lubrif|\d+w[ /-]?\d|oleo/.test(norm(title))?'Lubrificantes':'Outros fluidos'
export default function FuelPrices({companyId}){
 const [places,setPlaces]=useState([]),[term,setTerm]=useState(''),[archive,setArchive]=useState()
 const [data,setData]=useState(),[geo,setGeo]=useState({}),[online,setOnline]=useState([]),[err,warn]=useState(''),[storeError,alertStore]=useState(false)
 const [tab,change]=useState('Combustíveis'),[fuel,choose]=useState('GASOLINA COMUM'),[region,R]=useState(''),[uf,U]=useState(''),[district,D]=useState(''),[city,C]=useState(''),[search,find]=useState(''),[map,M]=useState(true),[price,P]=useState(''),[revision,reload]=useState(0),[busy,B]=useState(true)
 useEffect(()=>{
 let live=true
 const json=async path=>{const r=await fetch(path,{signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error();return r.json()}
 json('/fuel-cities.json').then(list=>{if(live)setPlaces(list)}).catch(()=>{})
 json('/api/commercial-geography').then(rows=>{if(live){setPlaces(old=>old.length?old:rows.map(([u,c])=>[u,c]));setGeo(Object.fromEntries(rows.map(([state,name,d])=>[state+norm(name),d])))} }).catch(()=>{})
 async function load(){
 B(true)
 supabase.rpc('hydra_auto_prices',{p_company:companyId}).then(({data,error})=>{if(live){alertStore(!!error);if(!error)setOnline(data||[])}},()=>{if(live)alertStore(true)})
 try{
 const a=await json('/api/fuel-prices').catch(async()=>({...await json('/anp-latest.json'),offline:true}))
 if(live){setData(prev=>prev?.end>a.end?prev:a);warn(a.offline?'ANP indisponível. Exibindo a última cópia disponível.':'')}
 }catch{if(live)warn('Não foi possível atualizar a pesquisa da ANP.')}
 finally{if(live)B(false)}
 }
 load()
 const timer=setInterval(()=>{if(!document.hidden)load()},1800000)
 return ()=>{live=false;clearInterval(timer)}
 },[companyId,revision])
 const area=(state='',reg='')=>{U(state);R(reg);D('');C('')}
 const index=useMemo(()=>new Map(places.map(([uf,city,lat,lon])=>[cityKey(uf,city),{uf,city,lat,lon,district:geo[uf+norm(city)]||''}])),[places,geo])
 const national=(data?.items||[]).filter(x=>x.product===fuel).map(x=>({...x,...index.get(cityKey(x.uf,x.city))}))
 const catalog=index.size?[...index.values()]:national
 const states=catalog.filter(x=>!region||regionFor(x.uf)===region)
 const local=states.filter(x=>!uf||x.uf===uf)
 const towns=local.filter(x=>!district||x.district===district)
 const rows=national.filter(x=>(!region||regionFor(x.uf)===region)&&(!uf||x.uf===uf)&&(!district||x.district===district)&&(!city||x.city===city)).sort((a,b)=>a.price-b.price)
 const place=city&&uf?index.get(cityKey(uf,city)):null
 const missing=place&&!rows.length
 const suggestions=term.trim().length>=2?catalog.filter(x=>norm(x.city+' '+x.uf).includes(norm(term))).sort((a,b)=>a.city.length-b.city.length).slice(0,10):[]
 const chooseCity=x=>{area(x.uf,regionFor(x.uf));C(x.city);setTerm('')}
 useEffect(()=>{
  if(!missing||archive)return
  let live=true
  const read=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(24000)});if(!r.ok)throw Error();return r.json()}
  read('/api/fuel-history').catch(()=>read('/fuel-history.json')).then(result=>{if(live)setArchive(result)}).catch(()=>{if(live)setArchive({error:true})})
  return ()=>{live=false}
 },[!!missing,archive])
 useEffect(()=>setArchive(null),[data?.end,revision])
 const previous=missing&&archive?.items?.find(x=>x.product===fuel&&cityKey(x.uf,x.city)===cityKey(uf,city)&&x.end<data?.end)
 const closest=missing?nearby(index,place,national):[]
 const unit=fuel==='GNV'?'m³':'L',ref=median(national.map(x=>x.price)),middle=median(rows.map(x=>x.price)),own=Number(price.replace(',','.'))
 const select=(label,val,choices,setter)=><label className="text-sm min-w-0">{label}<select className="field mt-1 w-full" value={val} onChange={e=>setter(e.target.value)}><option value="">Todos</option>{choices.map(v=><option key={v}>{v}</option>)}</select></label>
 const products=online.filter(a=>category(a.title)===tab&&norm(search).split(/\s+/).every(t=>norm(a.title).includes(t))).sort((a,b)=>a.price-b.price)
 return <section className="panel space-y-4">
 <div className="flex flex-wrap gap-2 items-center justify-between"><div className="flex gap-2 flex-wrap">{['Combustíveis','Por marca','Aditivos','Lubrificantes','Outros fluidos'].map(v=><button key={v} className={tab===v?'primary':'secondary'} aria-pressed={tab===v} onClick={()=>{change(v);find('')}}>{v}</button>)}</div>
 <button className="secondary" disabled={busy} onClick={()=>reload(n=>n+1)}>{busy?'Consultando…':'Atualizar'}</button></div>
 {tab==='Por marca'?<BrandedFuels places={places} revision={revision}/>:tab==='Combustíveis'?<>
 {err&&<p role="status">{err}</p>}
 {data&&<><p className="small"><a className="underline" href={data.url}>ANP · Semana de {date(data.start)} a {date(data.end)}</a> · Médias municipais de revenda por {unit}. A pesquisa cobre uma amostra de postos.</p>
 <label className="block">Buscar município em todo o Brasil · {index.size||catalog.length} municípios disponíveis
 <input className="field w-full mt-1" value={term} onChange={e=>setTerm(e.target.value)} placeholder="Digite a cidade, por exemplo Maracaju" onKeyDown={e=>{if(e.key==='Escape')setTerm('');if(e.key==='Enter'&&suggestions.length)chooseCity(suggestions[0])}}/></label>
 {term.trim().length>=2&&<div className="flex gap-2 flex-wrap">{suggestions.length?suggestions.map(x=><button key={x.city+x.uf} className="secondary" onClick={()=>chooseCity(x)}>{x.city} · {x.uf}</button>):'Município não encontrado.'}</div>}
 <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
 <label className="text-sm">Combustível<select className="field mt-1 w-full" value={fuel} onChange={e=>{choose(e.target.value);P('');area()}}>{Object.entries(names).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 {select('Região',region,Object.keys(regions),v=>area('',v))}
 {select('Estado',uf,unique(states.map(x=>x.uf)),v=>area(v,v?regionFor(v):region))}
 {select('Comarca',district,unique(local.map(x=>x.district)),v=>{D(v);C('')})}
 <label className="text-sm">Município<select className="field mt-1 w-full" value={city?uf+'|'+city:''} onChange={e=>{const [u,c]=e.target.value.split('|');if(c){U(u);R(regionFor(u))}C(c||'')}}><option value="">Todos</option>{towns.slice().sort((a,b)=>a.city.localeCompare(b.city,'pt-BR')).map(x=><option key={x.uf+x.city} value={x.uf+'|'+x.city}>{x.city} · {x.uf}</option>)}</select></label>
 </div>
 {missing&&<div className="rounded-xl border border-[var(--nx-line)] p-4 space-y-2">
 <strong>{city} · {uf} — sem preço local de {names[fuel]} nesta semana</strong>
 <p>{previous?<a href={previous.url} className="underline">Última média local encontrada · semana encerrada em {date(previous.end)} · {brl(previous.price)}/{unit}</a>:archive?.error?'Histórico indisponível.':archive?'Sem registro local nas '+archive.weeks+' semanas consultadas.':'Buscando semanas anteriores…'}</p>
 {closest.length>0&&<><p>Referências da semana em outros municípios · distância em linha reta</p>
 <div className="flex flex-wrap gap-2">{closest.map(x=><button className="secondary" key={x.uf+x.city} onClick={()=>chooseCity(x)}>{x.city}/{x.uf} · {Math.round(x.km)} km · {brl(x.price)}/{unit}</button>)}</div>
 <a className="small underline" href="https://github.com/kelvins/municipios-brasileiros">Coordenadas municipais · Kelvins</a></>}
 </div>}
 {!local.some(x=>x.district)&&local.length>0&&<p className="small">Comarcas indisponíveis neste recorte. Filtre por município.</p>}
 <div className="flex gap-2 flex-wrap">{Object.keys(regions).map(r=>{
 const values=national.filter(x=>regionFor(x.uf)===r).map(x=>x.price)
 return <button key={r} className={'flex-1 rounded-xl border border-[var(--nx-line)] p-3 text-left '+(region===r?'bg-[var(--nx-selected)]':'bg-[var(--nx-field)]')} onClick={()=>area('',r===region?'':r)}>
 <span className="small whitespace-nowrap">{r}</span><strong className="block text-xl whitespace-nowrap">{values.length?brl(median(values)):'—'}</strong><span className="small">{values.length} municípios</span></button>})}</div>
 <p className="small">Mediana dos preços médios municipais por região. Cada município tem o mesmo peso.</p>
 <div className="flex flex-wrap items-center gap-3">
 <button className={map?'secondary':'primary'} onClick={()=>M(false)}>Tabela</button><button className={map?'primary':'secondary'} onClick={()=>M(true)}>Mapa do Brasil</button>
 <button className="underline text-sm" onClick={()=>area()}>Ver Brasil</button>
 <label className="text-sm">Seu preço (R$/{unit}) <input className="field w-28" placeholder="Opcional" inputMode="decimal" value={price} onChange={e=>P(e.target.value)}/></label>
 <strong>{rows.length?'Mediana '+brl(middle):'Sem cotações neste recorte'}{own>0&&middle>0?' · Seu preço '+((own/middle-1)*100).toFixed(1).replace('.',',')+'% em relação à mediana':''}</strong></div>
 {map?<BrazilMap filter={{uf,region}} product={{fuel:true,name:names[fuel]+' · R$/'+unit,price:ref}} rows={rows} national={national} onArea={area}/>:<div className="overflow-auto max-h-[60vh]"><table className="w-full text-sm text-left"><thead className="sticky top-0 bg-[var(--nx-sidebar)]"><tr>{['Município','UF','Comarca','Postos','Mínimo','Média','Máximo'].map(x=><th key={x} className="p-2">{x}</th>)}</tr></thead>
 <tbody>{rows.map(a=><tr className="border-t border-[var(--nx-line)]" key={a.city+a.uf}>{[a.city,a.uf,a.district||'—',a.count||'—',a.min?brl(a.min):'—',brl(a.price),a.max?brl(a.max):'—'].map((v,i)=><td className="p-2 whitespace-nowrap" key={i}>{v}</td>)}</tr>)}</tbody></table></div>}</>}
 </>:<>
 <p className="small">AutoZ · Ofertas online por embalagem, sem frete e sem localização confirmada. Atualização a cada 6 horas. Confira o volume e os kits.</p>
 <input className="field w-full" placeholder="Buscar por produto, marca ou viscosidade" type="search" value={search} onChange={e=>find(e.target.value)}/>
 <p>{storeError?'Falha ao consultar a loja.':products.length+' ofertas'}</p>
 {products.map(a=><div className="flex justify-between gap-3 border-b border-[var(--nx-line)] pb-3" key={a.sku}><div><a className="underline" target="_blank" rel="noopener noreferrer" href={'https://www.autoz.com.br/'+encodeURIComponent(a.slug)+'/p'}>{a.title}</a><p className="small">{new Date(a.seen).toLocaleString('pt-BR')}</p></div><strong className="whitespace-nowrap">{brl(+a.price)}</strong></div>)}
 </>}
 </section>
}
