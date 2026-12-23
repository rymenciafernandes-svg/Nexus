import {useState,useEffect} from 'react'
import {norm} from './market'

const brands=['Petrobras Grid','Petrobras Podium','Shell V-Power','Shell V-Power Racing','Ipiranga Octapro']
async function read(path){
 const r=await fetch(path,{signal:AbortSignal.timeout(16000)})
 if(!r.ok)throw Error()
 return r.json()
}
export default function BrandedFuels({revision}){
 const [data,set]=useState(),[status,say]=useState(''),[brand,choose]=useState(''),[query,search]=useState('')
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
 const rows=data?.items.filter(x=>(!brand||brand===x.brand)&&norm([x.city,x.station,x.address,x.title].join(' ')).includes(norm(query)))||[]
 return <>
 <div className="flex flex-wrap gap-2">
 {['',...brands].map(b=><button key={b} aria-pressed={brand===b} className={brand===b?'primary':'secondary'} onClick={()=>{choose(b);search('')}}>{b||'Todas'}{data?' · '+data.items.filter(x=>!b||b===x.brand).length:''}</button>)}
 </div>
 <p>Gasolinas · Nordeste · Alagoas. Última venda por litro nos registros que identificam a marca. A cobertura depende dos postos exibidos pela fonte.</p>
 <p role="status">{status}</p>
 {data&&<>
 <p className="text-sm"><a className="underline" href={data.source} target="_blank" rel="noreferrer">Economiza Alagoas · Sefaz</a> · Consulta em {new Date(data.at).toLocaleString('pt-BR')} (hora local)</p>
 <input aria-label="Pesquisar posto ou município" placeholder="Município, posto ou endereço" value={query} onChange={e=>search(e.target.value)}/>
 {!rows.length?<p>{query?'Nenhum resultado para a busca.':'Sem cotação confirmada nesta consulta.'}</p>:
 <div className="overflow-auto max-h-[60vh]"><table className="w-full text-sm text-left">
 <thead><tr>{['Gasolina','R$/L','Município','Posto','Descrição na fonte'].map(h=><th className="p-2" key={h}>{h}</th>)}</tr></thead>
 <tbody>{rows.map((x,i)=><tr key={i} className="border-t border-[var(--nx-line)]">
 <td className="p-2">{x.brand}</td><td className="p-2 font-bold">{x.price.toFixed(3).replace('.',',')}</td><td className="p-2">{x.city}/{x.uf}</td><td className="p-2">{x.station}<br/>{x.address}</td><td className="p-2">{x.title}</td>
 </tr>)}</tbody></table></div>}
 </>}
 </>
}
