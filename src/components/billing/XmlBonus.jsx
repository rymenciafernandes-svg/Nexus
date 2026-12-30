import {useEffect,useState} from 'react'
import {supabase} from '../../lib/supabase'
import ReceiptDialog from '../stock/ReceiptDialog'
import {bonus,match,units} from '../../lib/xmlBonus.mjs'

export default function XmlBonus({note,products,companyId}){
 const candidates=note.items.filter(p=>bonus(p,note))
 const [rows,set]=useState([]),[error,E]=useState(''),[busy,B]=useState(false),[dialog,D]=useState(null),[result,R]=useState(''),[refresh,F]=useState(0),[used,U]=useState([])
 useEffect(()=>{
  if(!candidates.length)return
  let live=true
  async function load(){
   const out=[]
   for(let i=0;;i+=500){
    const {data,error}=await supabase.from('hydra_exchanges').select('id,revision,code,product,barcode,qty,supplier,requested,reason,cost,status,pickup_id,invoice,batch').eq('company_id',companyId).in('status',['Pendente','Solicitada','Aguardando entrega']).order('id').range(i,i+499)
    if(error)throw error
    out.push(...data)
    if(data.length<500)break
   }
   const {data,error}=await supabase.from('hydra_exchange_bonus').select('line_no').eq('company_id',companyId).eq('nfe',note.key)
   if(error)throw error
   if(live){set(out);U(data.map(x=>x.line_no))}
  }
  load().catch(()=>{if(live)E('Não foi possível consultar as trocas do posto.')})
  return ()=>{live=false}
 },[companyId,note.key,refresh])
 if(!candidates.length)return null
 function done(id){
  R('Reposição confirmada. Troca concluída e vinculada à NF-e.')
  D(id?{id}:null);F(v=>v+1);window.dispatchEvent(new Event('hydra-exchanges'))
 }
 async function confirmItem(p,x){
  const params={p_id:x.id,p_revision:x.revision,p_key:note.key,p_line:p.line,p_qty:units(p),p_supplier:note.supplier,p_product:p.name}
  E('');R('')
  if(!window.confirm('Confirma que '+note.supplier+' repôs '+x.qty+' de '+x.product+' da troca com '+x.supplier+'? Confira fornecedor, unidade e destinatário. A confirmação conclui a troca pelo custo integral.'))return
  if(x.pickup_id){D({items:[x],bonus:params});return}
  B(true)
  try{
   const {error}=await supabase.rpc('hydra_confirm_bonus',params)
   if(error){E('Não foi possível concluir. Confira se o item já foi usado ou a troca foi alterada.');F(v=>v+1)}
   else done()
  }finally{B(false)}
 }
 return <section className="panel space-y-3">
 <h3 className="font-bold">Bonificações e trocas · {candidates.length} itens para revisar</h3>
 <p className="small">Confira se é uma reposição do fornecedor. Cada item da NF-e pode quitar uma única troca integral. A confirmação não movimenta o estoque.</p>
 {error&&<p role="alert">{error}</p>}{result&&<p role="status">{result}</p>}
 {dialog&&<ReceiptDialog dialog={dialog} companyId={companyId} close={()=>D(null)} done={done}/>}
 {candidates.map(p=>{
 const linked=products.find(q=>String(q.id)===p.match)
 const options=rows.filter(x=>match(p,x,linked))
 return <article key={p.id} className="border-t border-[var(--nx-line)] pt-3 space-y-2">
 <strong>Item {p.line} · {p.name}</strong><p className="small">{bonus(p,note)} · {p.q} {p.unit} · {note.supplier}</p>
 {used.includes(p.line)?<p>Item já vinculado a uma troca.</p>:!options.length?<p className="small">Nenhuma troca aberta correspondente. Confira o vínculo do produto abaixo.</p>:options.map(x=>{
 const issue=note.recipientId.replace(/\D/g,'')!=='48657758000123'?'Confira o destinatário. A NF-e precisa pertencer ao Posto Carreteiro.':!/^\d{44}$/.test(note.key)||!Number.isInteger(p.line)||p.line<1?'Chave ou número de item inválido.':!units(p)?'Confira a quantidade recebida e o fator de embalagem no item abaixo.':units(p)!==Number(x.qty)?'Quantidade diferente da troca. Confira a embalagem.':''
 return <div key={x.id} className="rounded-xl p-3 bg-[var(--nx-field)] space-y-2">
 <p>{match(p,x,linked)} · {x.product} · {x.qty} na troca</p>
 <p>Fornecedor da troca · {x.supplier} · {x.requested.split('-').reverse().join('/')} · {x.reason}</p>
 {issue?<p className="text-amber-400">{issue}</p>:<button disabled={busy} className="primary" onClick={()=>confirmItem(p,x)}>{x.pickup_id?'Assinar reposição':'Confirmar reposição'} · {units(p)}</button>}
 </div>})}</article>})}
 </section>
}