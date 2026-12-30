import {useEffect,useState} from 'react'
import {supabase} from '../../../lib/supabase'
import {brl} from './commerce'

const stores={'gbarbosa.com.br':'GBarbosa','atacadao.com.br':'Atacadão','zaffari.com.br':'Zaffari','supermercadospaguemenos.com.br':'Pague Menos','mercantilatacado.com.br':'Mercantil Atacado','supernosso.com':'Supernosso','savegnago.com.br':'Savegnago','prezunic.com.br':'Prezunic','mercantilrodrigues.com.br':'Mercantil Rodrigues'}
export default function WebPrices({companyId,product,ean}){
 const [data,set]=useState(),[status,msg]=useState(''),[busy,wait]=useState(false),[only,filter]=useState(false),[queued,queue]=useState(false)
 const id=product.id
 useEffect(()=>{
  let live=true,running=false
  async function load(){
   if(running||document.hidden)return
   running=true
   try{
    const {data,error}=await supabase.rpc('hydra_web_prices',{p_company:companyId,p_product:id,prioritize:false})
    if(!live)return
    if(error)throw error
    set(data)
    if(!queued)msg('')
   }catch{if(live)msg('Não foi possível atualizar as ofertas.')}finally{running=false}
  }
  const delay=setTimeout(load,400)
  const timer=setInterval(load,queued?30000:180000)
  document.addEventListener('visibilitychange',load)
  const end=queued?setTimeout(()=>{queue(false);msg('')},180000):null
  return ()=>{live=false;clearInterval(timer);clearTimeout(delay);clearTimeout(end);document.removeEventListener('visibilitychange',load)}
 },[companyId,id,queued])
 async function prioritize(){
  wait(true)
  try{
   const {error}=await supabase.rpc('hydra_web_prices',{p_company:companyId,p_product:id,prioritize:true})
   if(error)throw error
   queue(true);msg('Prioridade solicitada. Consultas recentes são reaproveitadas por 30 minutos.')
  }catch{msg('Falha ao solicitar prioridade.')}finally{wait(false)}
 }
 const hits=data?.hits||[],matches=hits.filter(x=>x.exact),shown=only?matches:hits
 if(data===null)return <p className="small">Produto fora da busca automática das lojas online.</p>
 return <section className="panel space-y-3">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <div><h3 className="font-semibold">Comparar lojas online</h3><p className="small">{product.name} · {ean?'EAN '+ean+' e nome':'Busca por nome'}</p></div>
   <button type="button" className="secondary" disabled={busy||queued} onClick={prioritize}>{queued?'Prioridade solicitada':'Priorizar busca'}</button>
  </div>
  <p role="status" className="small">{status||(!data?'Consultando…':data.checked?data.stores+' de 4 lojas consultadas nas últimas 72 h.':'Aguardando consulta automática em lote.')}</p>
  {data&&<details open={matches.length>0}>
   <summary className="cursor-pointer font-semibold">{matches.length} com EAN igual · {hits.length-matches.length} sugestões pelo nome</summary>
   <p className="small my-2">Confira sabor, volume, kits e frete. Preços online sem localidade confirmada ficam fora do mapa e da mediana regional.</p>
   {matches.length>0&&<label className="text-sm"><input type="checkbox" checked={only} onChange={e=>filter(e.target.checked)}/> Somente EAN igual</label>}
   <div className="max-h-80 overflow-auto">{shown.map(a=><div key={a.host+a.sku} className="py-3 border-b border-[var(--nx-line)] flex justify-between gap-3 text-sm">
    <div className="min-w-0 break-words"><strong>{stores[a.host]}</strong> · {a.exact?'EAN igual':'Conferir nome'}
    <div>{stores[a.host]&&<a className="underline" target="_blank" rel="noopener noreferrer" href={'https://www.'+a.host+'/'+encodeURIComponent(a.slug)+'/p'}>{a.title}</a>}</div>
    <div className="small">{a.ean||'Sem EAN'} · {new Date(a.started).toLocaleString('pt-BR')}</div></div>
    <strong className="whitespace-nowrap">{brl(+a.price)}</strong>
   </div>)}</div>
  </details>}
 </section>
}
