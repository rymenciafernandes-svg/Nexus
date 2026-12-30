import {useState,useEffect,useRef} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {supabase} from '../../lib/supabase'

const money=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const terms={
 retirada:'Declaro que recebi os produtos relacionados para análise e troca junto ao fornecedor.',
 reposição:'Confirmo o recebimento integral das mercadorias de reposição relacionadas neste comprovante.'
}
function Items({items}){
 return <>
 <table style={{width:'100%',borderCollapse:'collapse',fontSize:13,textAlign:'left'}}>
 <thead><tr>{['Produto / Lote / NF','Qtd.','Total'].map(h=><th key={h} style={{padding:6}}>{h}</th>)}</tr></thead>
 <tbody>{items.map(x=><tr key={x.id} style={{borderTop:'1px solid #999',breakInside:'avoid'}}>
 <td style={{padding:6}}>{x.code} {x.product}<br/>{x.reason} · Lote {x.batch||'—'} · NF {x.invoice||'—'}<br/>{money(Number(x.cost))} por unidade</td>
 <td style={{padding:6}}>{x.qty}</td><td style={{padding:6}}>{money(x.qty*x.cost)}</td>
 </tr>)}</tbody></table>
 <p style={{textAlign:'right',fontWeight:700}}>Total · {money(items.reduce((a,x)=>a+Math.round(x.cost*x.qty*100),0)/100)}</p></>
}
function Sign({items,done,cancel,bonus}){
 const canvas=useRef(),point=useRef(),length=useRef(0)
 const [signer,name]=useState(''),[busy,B]=useState(false),[error,E]=useState('')
 const kind=items[0].pickup_id?'reposição':'retirada'
 function position(e){
  const r=canvas.current.getBoundingClientRect()
  return {x:(e.clientX-r.left)*900/r.width,y:(e.clientY-r.top)*330/r.height,id:e.pointerId}
 }
 function draw(e){
  const a=point.current
  if(!a||a.id!==e.pointerId||busy)return
  const b=position(e),ctx=canvas.current.getContext('2d')
  ctx.strokeStyle='#101c36';ctx.lineWidth=4;ctx.lineCap='round'
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()
  length.current+=Math.hypot(a.x-b.x,a.y-b.y);point.current=b
 }
 async function send(e){
  e.preventDefault()
  if(busy)return
  if(signer.trim().length<2||length.current<45)return E('Informe o nome e assine no quadro branco.')
  B(true);E('')
  try{
   const {data,error}=await supabase.rpc(bonus?'hydra_confirm_bonus':'hydra_sign_exchange',{...(bonus||{p_kind:kind,p_items:items.map(({id,revision})=>({id,revision}))}),p_signer:signer.trim(),p_statement:terms[kind],p_signature:canvas.current.toDataURL('image/png')})
   if(error||!data)throw Error()
   done(data)
  }catch{E('Não foi possível confirmar. Confira a conexão e atualize a lista antes de tentar novamente.')}finally{B(false)}
 }
 return <form onSubmit={send} className="space-y-4">
 <h2 className="text-lg font-bold">Registrar {kind} · {items[0].supplier}</h2>
 <Items items={items}/>
 <label className="block text-sm">{kind==='retirada'?'Nome do vendedor ou responsável pela retirada':'Nome de quem recebeu a reposição no posto'}
 <input className="field w-full mt-1" autoComplete="off" required maxLength={120} value={signer} disabled={busy} onChange={e=>name(e.target.value)}/></label>
 <p>{terms[kind]}</p>
 {kind==='reposição'&&<p className="small">Ao confirmar, os itens acima serão concluídos pelo custo integral.</p>}
 <div>Assinatura · use o dedo, a caneta ou o mouse</div>
 <canvas width="900" height="330" ref={canvas} aria-label="Área de assinatura" className="block w-full bg-white rounded-lg cursor-crosshair touch-none"
 onPointerDown={e=>{if(!busy&&e.isPrimary){e.currentTarget.setPointerCapture(e.pointerId);point.current=position(e)}}} onPointerMove={draw} onLostPointerCapture={e=>{if(e.pointerId===point.current?.id)point.current=null}}/>
 {error&&<p role="alert">{error}</p>}
 <div className="flex flex-wrap gap-2">
 <button type="button" disabled={busy} className="secondary" onClick={()=>{canvas.current.getContext('2d').clearRect(0,0,900,330);length.current=0}}>Limpar assinatura</button>
 <button type="button" disabled={busy} className="secondary" onClick={cancel}>Cancelar</button>
 <button className="primary" disabled={busy}>{busy?'Salvando…':'Confirmar '+kind}</button>
 </div></form>
}

function Receipt({id,companyId}){
 const paper=useRef()
 const [r,set]=useState(),[error,E]=useState('')
 useEffect(()=>{
  let live=true
  supabase.from('hydra_exchange_receipts').select('*').eq('company_id',companyId).eq('id',id).single().then(({data})=>{if(live){if(data)set(data);else E('Comprovante indisponível. Confira a conexão e a empresa selecionada.')}})
  return ()=>{live=false}
 },[id,companyId])
 function print(){
  const w=window.open('','_blank')
  if(!w)return E('Permita abrir a janela de impressão.')
  w.opener=null
  w.document.write('<!DOCTYPE html><meta charset="utf-8"><title>Comprovante HYDRA '+r.number+'</title><style>@page{size:A4;margin:14mm}body{font:14px Arial;color:#111}tr{break-inside:avoid}</style><body>')
  w.document.body.appendChild(paper.current.cloneNode(true))
  w.document.close()
  Promise.all(Array.from(w.document.images,img=>img.decode())).then(()=>{w.focus();w.print()}).catch(()=>E('Erro ao preparar assinatura para impressão.'))
 }
 if(!r)return <p>{error||'Consultando comprovante…'}</p>
 const link='https://hydraprojet.vercel.app/?comprovante='+r.id
 return <>
 <div ref={paper} style={{background:'white',color:'#111',padding:14,lineHeight:1.6,overflowWrap:'anywhere'}}>
 <h2 style={{fontWeight:700,fontSize:18}}>Comprovante de {r.kind} Nº {r.number}</h2>
 <p>Posto Carreteiro Copasul · {new Date(r.created_at).toLocaleString('pt-BR',{timeZone:'America/Campo_Grande'})} (MS)</p>
 <p>Fornecedor · {r.supplier}</p><p>Registrado por {r.operator_name}</p>
 <Items items={r.items}/>
 <div style={{breakInside:'avoid',marginTop:20}}><p>{r.statement}</p>
 <img alt="Assinatura" src={r.signature} style={{width:300,maxWidth:'100%',display:'block'}}/>
 <p style={{borderTop:'1px solid #666'}}>{r.signer} · Assinatura manuscrita</p>
 <div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}>
 <QRCodeSVG value={link} size={152} level="M" marginSize={4}/>
 <a href={link} style={{flex:'1 1 130px',color:'#174435'}}>Consultar original no HYDRA<br/>Acesso restrito ao posto</a></div></div></div>
 {error&&<p>{error}</p>}
 <button className="primary mt-3" onClick={print}>Imprimir / Salvar PDF</button></>
}
export default function ReceiptDialog({dialog,companyId,close,done}){
 const ref=useRef()
 useEffect(()=>{const d=ref.current;d.showModal();return ()=>d.close()},[])
 return <dialog ref={ref} className="panel m-auto max-h-[92dvh] overflow-auto w-[min(94vw,680px)] text-[var(--nx-ink)] backdrop:bg-black/70" aria-label="Comprovante de troca" onCancel={e=>{e.preventDefault();if(dialog.id)close()}}>
 {dialog.id?<><button className="secondary mb-3" onClick={close}>Fechar</button><Receipt id={dialog.id} companyId={companyId}/></>:<Sign bonus={dialog.bonus} items={dialog.items} done={done} cancel={close}/>}
 </dialog>
}