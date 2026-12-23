import BrandedFuels from './BrandedFuels'
import {useEffect,useState} from 'react'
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
 const [data,setData]=useState(),[geo,setGeo]=useState({}),[online,setOnline]=useState([]),[err,warn]=useState(''),[storeError,alertStore]=useState(false)
 const [tab,change]=useState('Combustíveis'),[fuel,choose]=useState('GASOLINA COMUM'),[region,R]=useState(''),[uf,U]=useState(''),[district,D]=useState(''),[city,C]=useState(''),[search,find]=useState(''),[map,M]=useState(true),[price,P]=useState(''),[revision,reload]=useState(0),[busy,B]=useState(true)
 useEffect(()=>{
 let live=true
 const json=async path=>{const r=await fetch(path,{signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error();return r.json()}
 json('/api/commercial-geography').then(rows=>{if(live)setGeo(Object.fromEntries(rows.map(([state,name,d])=>[state+norm(name),d]))) }).catch(()=>{})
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
 const national=(data?.items||[]).filter(x=>x.product===fuel).map(x=>({...x,district:geo[x.uf+norm(x.city)]||''}))
 const states=national.filter(x=>!region||regionFor(x.uf)===region)
 const local=states.filter(x=>!uf||x.uf===uf)
 const towns=local.filter(x=>!district||x.district===district)
 const rows=towns.filter(x=>!city||x.city===city).sort((a,b)=>a.price-b.price)
 const unit=fuel==='GNV'?'m³':'L',ref=median(national.map(x=>x.price)),middle=median(rows.map(x=>x.price)),own=Number(price.replace(',','.'))
 const select=(label,val,choices,setter)=><label className="text-sm min-w-0">{label}<select className="field mt-1 w-full" value={val} onChange={e=>setter(e.target.value)}><option value="">Todos</option>{choices.map(v=><option key={v}>{v}</option>)}</select></label>
 const products=online.filter(a=>category(a.title)===tab&&norm(search).split(/\s+/).every(t=>norm(a.title).includes(t))).sort((a,b)=>a.price-b.price)
 return <section className="panel space-y-4">
 <div className="flex flex-wrap gap-2 items-center justify-between"><div className="flex gap-2 flex-wrap">{['Combustíveis','Por marca','Aditivos','Lubrificantes','Outros fluidos'].map(v=><button key={v} className={tab===v?'primary':'secondary'} aria-pressed={tab===v} onClick={()=>{change(v);find('')}}>{v}</button>)}</div>
 <button className="secondary" disabled={busy} onClick={()=>reload(n=>n+1)}>{busy?'Consultando…':'Atualizar'}</button></div>
 {tab==='Por marca'?<BrandedFuels revision={revision}/>:tab==='Combustíveis'?<>
 {err&&<p role="status">{err}</p>}
 {data&&<><p className="small"><a className="underline" href={data.url}>ANP · Semana de {date(data.start)} a {date(data.end)}</a> · Médias municipais de revenda por {unit}. A pesquisa cobre uma amostra de postos.</p>
 <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
 <label className="text-sm">Combustível<select className="field mt-1 w-full" value={fuel} onChange={e=>{choose(e.target.value);P('');area()}}>{Object.entries(names).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 {select('Região',region,Object.keys(regions),v=>area('',v))}
 {select('Estado',uf,unique(states.map(x=>x.uf)),v=>area(v,v?regionFor(v):region))}
 {select('Comarca',district,unique(local.map(x=>x.district)),v=>{D(v);C('')})}
 {select('Município',city,unique(towns.map(x=>x.city)),C)}
 </div>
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
