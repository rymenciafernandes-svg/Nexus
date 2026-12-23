import {useState,useEffect} from 'react'
import {cityKey} from '../../../lib/nearby.mjs'
import BrazilMap from './BrazilMap'
import {norm,regions,median} from './market'

const surveys=[
 {brand:'Petrobras Podium',city:'Ouro Preto',uf:'MG',station:'Posto não informado',address:'',title:'Procon · Mais Minas (publicação)',date:'2026-12-13',price:9.99,source:'https://maisminas.com.br/noticias-de-ouro-preto/diesel-s-10-chega-a-r-799-em-ouro-preto-e-gasolina-custa-r-627-na-maioria-dos-postos-da-sede-aponta-procon/'},
 {brand:'Petrobras Podium',city:'Corumbá',uf:'MS',station:'Posto JM Paulista',address:'',title:'Procon Corumbá',date:'2026-04-06',price:8.09,source:'https://corumba.ms.gov.br/public/uploads/galeria/2026/PROCON/PRECONAMIRA/Pre%C3%A7os%20combust%C3%ADveis%20DIA%2006-04-2026.pdf'}
]
const brands=['Petrobras Grid','Petrobras Podium','Shell V-Power','Shell V-Power Racing','Ipiranga Octapro']
async function read(path){
 const r=await fetch(path,{signal:AbortSignal.timeout(16000)})
 if(!r.ok)throw Error()
 return r.json()
}
export default function BrandedFuels({revision,places=[]}){
 const [data,set]=useState(),[status,say]=useState(''),[brand,choose]=useState('Petrobras Podium'),[query,search]=useState('')
 const [area,setArea]=useState({}),[history,past]=useState(false),[map,show]=useState(true)
 useEffect(()=>{
  let live=true
  async function update(){
   if(live)say('Consultando preços por marca…')
   try{
    const result=await read('/api/brand-fuels')
    if(live){set(result);say('')}
   }catch{
    try{
     const copy=await read('/brand-latest.json')
     if(live){set(old=>old?.at>copy.at?old:copy);say('Fonte indisponível. Exibindo dados anteriores.')}
    }catch{if(live)say('Falha ao atualizar. Confira a data da consulta antes de usar os preços.')}
   }
  }
  update()
  const timer=setInterval(()=>{if(!document.hidden)update()},1800000)
  return ()=>{live=false;clearInterval(timer)}
 },[revision])
 const [stations,save]=useState(),[flags,toggle]=useState(true),[flag,select]=useState(''),[type,pick]=useState('GASOLINA ADITIVADA'),[limit,more]=useState(80),[message,notify]=useState('')
 useEffect(()=>{
  let live=true
  async function refresh(){
   if(live)notify('Consultando postos da ANP…')
   try{
    const r=await read('/api/station-prices').catch(async()=>({...await read('/stations-latest.json'),offline:true}))
    if(live){save(old=>old?.end>r.end?old:r);notify(r.offline?'Exibindo a última pesquisa salva.':'')}
   }catch{if(live)notify('Falha na atualização da ANP. Verifique o período exibido.')}
  }
  refresh()
  const id=setInterval(()=>{if(!document.hidden)refresh()},1800000)
  return ()=>{live=false;clearInterval(id)}
 },[revision])
 useEffect(()=>more(80),[flags,flag,type,brand,area,query,history])
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
 const offers=[...surveys,...(data?.items||[]).map(x=>({...x,date:data.at.slice(0,10),source:data.source}))].filter(x=>{
  const age=(Date.parse(today)-Date.parse(x.date))/86400000
  return history?age>=30:age>=0&&age<30
 })
 const all=stations?.items||[]
 const options=[...new Set(all.filter(x=>x.product===type).map(x=>x.flag))].sort()
 const pool=flags?all.filter(x=>x.product===type&&(!flag||x.flag===flag)).map(x=>({...x,brand:x.flag,title:'ANP',source:stations.url})):offers.filter(x=>x.brand===brand)
 const national=pool.filter(x=>norm([x.brand,x.city,x.uf,x.station,x.address,x.title].join(' ')).includes(norm(query)))
 const rows=national.filter(x=>(!area.city||cityKey(x.uf,x.city)===cityKey(area.uf,area.city))&&(!area.uf||area.uf===x.uf)&&(!area.region||regions[area.region]?.split(' ').includes(x.uf)))
 return <>
 <div className="flex flex-wrap gap-2">
 {[true,false].map(v=><button key={String(v)} aria-pressed={flags===v} className={flags===v?'primary':'secondary'} onClick={()=>{toggle(v);setArea({});search('')}}>{v?'Bandeiras · ANP':'Produtos por marca'}</button>)}
 </div>
 <div className="flex flex-wrap gap-2">
 {flags?<><select aria-label="Tipo de gasolina" value={type} onChange={e=>{pick(e.target.value);select('');search('');setArea({})}}>
 {[...new Set(['GASOLINA ADITIVADA','GASOLINA COMUM',...all.map(x=>x.product)])].map(p=><option key={p}>{p}</option>)}</select>
 <select className="max-w-full" aria-label="Bandeira" value={flag} onChange={e=>{select(e.target.value);search('');setArea({})}}><option value="">Todas as bandeiras</option>{options.map(f=><option key={f}>{f}</option>)}</select></>:brands.map(b=><button key={b} aria-pressed={brand===b} className={brand===b?'primary':'secondary'} onClick={()=>{choose(b);search('');setArea({})}}>{b} · {offers.filter(x=>x.brand===b).length}</button>)}
 </div>
 <div className="flex flex-wrap items-center gap-2">
 <button className={map?'primary':'secondary'} onClick={()=>show(true)}>Mapa do Brasil</button>
 <button className={!map?'primary':'secondary'} onClick={()=>show(false)}>Tabela</button>
 {!flags&&<select aria-label="Período" value={history?'old':'recent'} onChange={e=>{past(e.target.value==='old');setArea({});search('')}}>
 <option value="recent">Últimos 30 dias</option><option value="old">Histórico · anteriores a 30 dias</option></select>}
 {area.uf&&<select aria-label="Município" className="max-w-full" value={area.city||''} onChange={e=>setArea({...area,city:e.target.value})}>
 <option value="">Todos os municípios</option>
 {area.uf&&places.filter(([u])=>u===area.uf).map(([,name])=><option key={name}>{name}</option>)}
 </select>}
 <input className="flex-1 min-w-0" aria-label="Pesquisar posto ou município" placeholder="Município, UF, posto ou endereço" value={query} onChange={e=>{search(e.target.value);setArea({})}}/>
 {(area.region||area.uf)&&<button className="secondary" onClick={()=>setArea({})}>{area.uf||area.region} · Limpar filtro</button>}
 </div>
 {flags?<p className="small">ANP {stations&&<a href={stations.url} className="underline">· {stations.start.split('-').reverse().join('/')} a {stations.end.split('-').reverse().join('/')}</a>} · A bandeira identifica a rede do posto. Para consultar Grid, Podium e outras linhas específicas, selecione Produtos por marca.</p>:<p className="small">Preços por litro. AL · última venda na consulta da Sefaz. MG e MS · pesquisas pontuais do Procon. Datas e fontes na tabela. Estados sem marcador não têm cotação nesta seleção.</p>}
 {(flags?message:status)&&<p role="status">{flags?message:status}</p>}
 {map&&<BrazilMap filter={area} product={{branded:true,name:(flags?type+' · '+(flag||'Todas as bandeiras'):brand)+' · R$/L',price:median(national.map(x=>x.price))}} rows={rows} national={national} onArea={(uf,region)=>setArea({uf,region})}/>}
 <strong>{rows.length} cotações · {area.city||area.uf||area.region||'Brasil'}</strong>
 {!rows.length?<p>{query?'Nenhum resultado para a busca.':'Sem cotação confirmada nesta consulta.'}</p>:
 <div className="overflow-auto max-h-[60vh]"><table className="w-full text-sm text-left">
 <thead><tr>{[flags?'Bandeira':'Gasolina','R$/L','Município','Posto','Data e fonte'].map(h=><th className="p-2" key={h}>{h}</th>)}</tr></thead>
 <tbody>{rows.slice(0,limit).map((x,i)=><tr key={i} className="border-t border-[var(--nx-line)]">
 <td className="p-2">{x.brand}</td><td className="p-2 font-bold">{x.price.toFixed(3).replace('.',',')}</td><td className="p-2">{x.city}/{x.uf}</td><td className="p-2">{x.station}<br/>{x.address}</td><td className="p-2">{x.date.split('-').reverse().join('/')}<br/><a className="underline" href={x.source} target="_blank" rel="noreferrer">{x.title}</a></td>
 </tr>)}</tbody></table>{rows.length>limit&&<button className="secondary" onClick={()=>more(n=>n+80)}>Mostrar mais postos</button>}</div>}
 </>
}
