import {useState,useEffect} from 'react'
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
export default function BrandedFuels({revision}){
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
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
 const offers=[...surveys,...(data?.items||[]).map(x=>({...x,date:data.at.slice(0,10),source:data.source}))].filter(x=>{
  const age=(Date.parse(today)-Date.parse(x.date))/86400000
  return history?age>=30:age>=0&&age<30
 })
 const national=offers.filter(x=>x.brand===brand&&norm([x.city,x.uf,x.station,x.address,x.title].join(' ')).includes(norm(query)))
 const rows=national.filter(x=>(!area.uf||area.uf===x.uf)&&(!area.region||regions[area.region]?.split(' ').includes(x.uf)))
 return <>
 <div className="flex flex-wrap gap-2">
 {brands.map(b=><button key={b} aria-pressed={brand===b} className={brand===b?'primary':'secondary'} onClick={()=>{choose(b);search('');setArea({})}}>{b} · {offers.filter(x=>x.brand===b).length}</button>)}
 </div>
 <div className="flex flex-wrap items-center gap-2">
 <button className={map?'primary':'secondary'} onClick={()=>show(true)}>Mapa do Brasil</button>
 <button className={!map?'primary':'secondary'} onClick={()=>show(false)}>Tabela</button>
 <select aria-label="Período" value={history?'old':'recent'} onChange={e=>{past(e.target.value==='old');setArea({});search('')}}>
 <option value="recent">Últimos 30 dias</option><option value="old">Histórico · anteriores a 30 dias</option></select>
 <input className="flex-1 min-w-0" aria-label="Pesquisar posto ou município" placeholder="Município, UF, posto ou endereço" value={query} onChange={e=>{search(e.target.value);setArea({})}}/>
 {(area.region||area.uf)&&<button className="secondary" onClick={()=>setArea({})}>{area.uf||area.region} · Limpar filtro</button>}
 </div>
 <p className="small">Preços por litro. AL · última venda na consulta da Sefaz. MG e MS · pesquisas pontuais do Procon. Datas e fontes na tabela. Estados sem marcador não têm cotação nesta seleção.</p>
 {status&&<p role="status">{status}</p>}
 {map&&<BrazilMap filter={area} product={{branded:true,name:brand+' · R$/L',price:median(national.map(x=>x.price))}} rows={rows} national={national} onArea={(uf,region)=>setArea({uf,region})}/>}
 <strong>{rows.length} cotações · {area.uf||area.region||'Brasil'}</strong>
 {!rows.length?<p>{query?'Nenhum resultado para a busca.':'Sem cotação confirmada nesta consulta.'}</p>:
 <div className="overflow-auto max-h-[60vh]"><table className="w-full text-sm text-left">
 <thead><tr>{['Gasolina','R$/L','Município','Posto','Data e fonte'].map(h=><th className="p-2" key={h}>{h}</th>)}</tr></thead>
 <tbody>{rows.map((x,i)=><tr key={i} className="border-t border-[var(--nx-line)]">
 <td className="p-2">{x.brand}</td><td className="p-2 font-bold">{x.price.toFixed(3).replace('.',',')}</td><td className="p-2">{x.city}/{x.uf}</td><td className="p-2">{x.station}<br/>{x.address}</td><td className="p-2">{x.date.split('-').reverse().join('/')}<br/><a className="underline" href={x.source} target="_blank" rel="noreferrer">{x.title}</a></td>
 </tr>)}</tbody></table></div>}
 </>
}
