import ReceiptDialog from './ReceiptDialog'
import {useState,useEffect,useRef} from 'react'
import {supabase} from '../../lib/supabase'
import {Camera,Plus,Printer,Trash2} from 'lucide-react'

const statuses=['Pendente','Solicitada','Aguardando entrega','Concluída','Recusada']
const solutions=['Reposição de mercadoria','Crédito na próxima compra','Desconto em nota fiscal','Ressarcimento financeiro']
const open=x=>statuses.slice(0,3).includes(x.status)
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Campo_Grande'})
const age=x=>Math.floor((Date.parse(today())-Date.parse(x.requested))/86400000)
const threshold=x=>open(x)&&[30,15,7].find(n=>age(x)>=n)
const money=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const total=rows=>rows.reduce((a,x)=>a+Math.round(x.qty*x.cost*100)/100,0)
const date=d=>d?.split('-').reverse().join('/')
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const blank=()=>({product:'',code:'',barcode:'',supplier:'',qty:1,cost:'',requested:today(),reason:'',notes:'',invoice:'',batch:'',expiry:'',status:'Pendente',resolution:'',recovered:0,origin:null})
const columns='id,product,code,barcode,supplier,qty,cost,requested,reason,notes,invoice,batch,expiry,status,resolution,recovered,origin,pickup_id,return_id,has_photo,history,revision'
async function pages(table,fields,id){
 const out=[]
 for(let i=0;;i+=500){
  let q=supabase.from(table).select(fields).eq('company_id',id)
  if(table==='nexus_stock_items')q=q.eq('active',true)
  const {data,error}=await q.order('id').range(i,i+499)
  if(error)throw error
  out.push(...data)
  if(data.length<500)return out
 }
}
function Scanner({found,close}){
 const [error,set]=useState('')
 useEffect(()=>{
  let live=true,reader,started
  import('html5-qrcode').then(async({Html5Qrcode})=>{
   if(!live)return
   reader=new Html5Qrcode('exchange-reader')
   started=reader.start({facingMode:'environment'},{fps:8},value=>{if(live)found(value)})
   await started
  }).catch(()=>{if(live)set('Câmera indisponível. Verifique a permissão ou digite o código.')})
  return ()=>{live=false;started?.then(()=>reader.stop()).catch(()=>{})}
 },[])
 return <div><div id="exchange-reader"/>{error}<button type="button" className="secondary" onClick={close}>Fechar câmera</button></div>
}
function printList(rows,supplier,company){
 const win=window.open('','_blank')
 if(!win)return false
 const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 win.opener=null
 win.document.write('<!doctype html><meta charset="utf-8"><title>Relação de trocas</title><style>@page{size:A4 landscape;margin:14mm}body{font:13px Arial}table{border-collapse:collapse;width:100%}td,th{border:1px solid;padding:7px;text-align:left;overflow-wrap:anywhere}tr,footer{break-inside:avoid}footer{display:flex;justify-content:space-around;padding-top:70px}span{border-top:1px solid;width:35%;text-align:center;padding:8px}</style><h2>'+esc(company)+' · Relação de trocas</h2><p>'+esc(supplier)+' · '+date(today())+'</p><table><thead><tr>'+['Solicitação','Código / Produto','Lote','NF','Qtd.','Motivo','Situação','Custo unit.','Total'].map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(x=>'<tr>'+[date(x.requested),x.code+' '+x.product,x.batch,x.invoice,x.qty,x.reason,x.status,money(x.cost),money(x.qty*x.cost)].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table><h3>Valor total dos produtos · '+money(total(rows))+'</h3><footer><span>Vendedor</span><span>Responsável pelo posto</span></footer>')
 win.document.close();win.focus();win.print();return true
}
export default function Exchanges({companyId,companyName,seed,consume,visible,receiptId,onRead}){
 const [list,setList]=useState([]),[items,setItems]=useState([]),[costs,setCosts]=useState([])
 const [form,F]=useState(null),[search,Q]=useState(''),[supplier,S]=useState(''),[filter,T]=useState('Abertas'),[term,U]=useState('')
 const [busy,B]=useState(false),[error,E]=useState(''),[camera,C]=useState(false),[ready,R]=useState(false),[photo,P]=useState(undefined),[warning,W]=useState('')
 const [selected,select]=useState([]),[dialog,show]=useState(null)
 useEffect(()=>{if(receiptId&&visible){show({id:receiptId});onRead()}},[receiptId,visible])
 useEffect(()=>select([]),[supplier,filter,term,form?.id])
 const seq=useRef(0),editor=useRef(null)
 async function load(){
  const n=++seq.current
  try{
   const rows=await pages('hydra_exchanges',columns,companyId)
   if(n===seq.current){setList(rows.sort((a,b)=>b.requested.localeCompare(a.requested)));R(true);W('')}
  }catch{if(n===seq.current)W('Não foi possível atualizar as trocas. Confira sua conexão.')}
 }
 useEffect(()=>{
  if(!visible)return
  load()
  const timer=setInterval(()=>{if(!document.hidden)load()},30000)
  window.addEventListener('focus',load)
  return ()=>{clearInterval(timer);window.removeEventListener('focus',load);seq.current++}
 },[visible])
 useEffect(()=>{
  if(!visible)return
  Promise.all([pages('nexus_stock_items','id,code,name,barcode,category',companyId),pages('nexus_commercial_products','code,cost',companyId)]).then(([a,b])=>{setItems(a);setCosts(b)}).catch(()=>E('Falha ao carregar o catálogo. Você pode preencher manualmente.'))
 },[visible])
 function begin(x){
  E('');C(false);Q('');P(undefined);F(x)
  if(x)requestAnimationFrame(()=>editor.current?.scrollIntoView({block:'start'}))
 }
 const product=x=>({product:x.name,barcode:x.barcode||'',code:x.code||'',cost:''})
 useEffect(()=>{
  if(!seed||!visible||!ready)return
  const existing=list.find(x=>x.origin===seed.id&&open(x))
  if(!form||window.confirm('Descartar a edição atual e abrir o lote de Validades?')){
   begin(existing||{...blank(),...product(seed.product),origin:seed.id,qty:seed.quantity,batch:seed.batch_code||'',expiry:seed.expiration_date,notes:seed.notes||'',reason:seed.expiration_date<today()?'Vencido':'Próximo ao vencimento'})
   if(existing)E('Este lote já possui uma troca aberta. Confira o registro existente.')
  }
  consume()
 },[seed,visible,ready])
 useEffect(()=>{
  if(!form?.code||form.cost!==''||form.id)return
  const matches=costs.filter(c=>String(c.code)===String(form.code))
  if(matches.length===1&&matches[0].cost!=null)F(old=>({...old,cost:matches[0].cost}))
 },[form?.code,costs,form?.product,form?.origin])
 const suppliers=[...new Set(list.map(x=>x.supplier))].sort()
 const matches=items.filter(x=>norm([x.name,x.code,x.barcode].join(' ')).includes(norm(search))).slice(0,15)
 function scan(value){
  C(false);const found=items.filter(x=>String(x.barcode||'')===value||String(x.code)===value)
  if(found.length===1){F(old=>({...old,...product(found[0])}));Q('')}
  else{Q(value);E('Confira o código e selecione o produto ou preencha manualmente.')}
 }
 async function image(file){
  if(!file)return
  B(true);E('')
  try{
   const img=await createImageBitmap(file),canvas=document.createElement('canvas'),ratio=Math.min(1,1200/Math.max(img.width,img.height))
   canvas.width=img.width*ratio;canvas.height=img.height*ratio;canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close()
   const data=canvas.toDataURL('image/jpeg',.74)
   if(data.length>900000)throw Error()
   P(data)
  }catch{E('Não foi possível anexar a foto. Tente uma imagem menor.')}finally{B(false)}
 }
 async function mutate(x,remove=false){
  if(busy||remove&&!confirm('Excluir a troca de '+x.product+' e seu histórico?'))return
  B(true);E('')
  try{
   const {id,history,revision,has_photo,pickup_id,return_id,...fields}=x
   const payload={...fields,supplier:x.supplier.trim(),company_id:companyId,expiry:x.expiry||null,resolution:x.status==='Concluída'?x.resolution:null,recovered:x.status==='Concluída'?x.recovered:0}
   if(photo!==undefined)payload.photo=photo
   const db=supabase.from('hydra_exchanges')
   const query=id?(remove?db.delete():db.update(payload)).eq('company_id',companyId).eq('id',id).eq('revision',revision):db.insert(payload)
   const {data,error}=await query.select('id')
   if(error||!data?.length){E(error?.code==='23505'?'Já existe uma troca aberta para esse lote.':!error?'Registro alterado em outro dispositivo. Cancele e reabra a troca.':'Falha ao salvar. Verifique os campos e a conexão.');await load();return}
   begin(null);if(!remove){S('');T(open(x)?'Abertas':x.status);U('')}
   await load();window.dispatchEvent(new Event('hydra-exchanges'))
  }finally{B(false)}
 }
 const rows=list.filter(x=>(!supplier||supplier===x.supplier)&&(filter==='Todas'||filter===x.status||filter==='Abertas'&&open(x)||filter==='Alertas'&&threshold(x))&&norm([x.product,x.code,x.barcode,x.invoice,x.supplier].join(' ')).includes(norm(term)))
 const chosen=rows.filter(x=>selected.includes(x.id)&&open(x))
 const eligible=x=>!chosen.length||(x.supplier===chosen[0].supplier&&!!x.pickup_id===!!chosen[0].pickup_id)
 const field=(key,label,type='text',props={})=><label className="text-sm">{label}<input className="field w-full mt-1" disabled={!!form.pickup_id&&(key!=='recovered'||!!form.return_id)} type={type} value={form[key]??''} onChange={e=>F({...form,[key]:e.target.value})} {...props}/></label>
 const pending=list.filter(open)
 return <section className="space-y-4">
 <div className="flex flex-wrap gap-3 justify-between items-center"><h2 className="font-bold text-xl">Controle de Trocas</h2><button className="primary flex items-center gap-2" disabled={!!form||busy} onClick={()=>begin(blank())}><Plus size={17}/>Nova troca</button></div>
 {dialog&&<ReceiptDialog dialog={dialog} companyId={companyId} close={()=>show(null)} done={id=>{select([]);show({id});load();window.dispatchEvent(new Event("hydra-exchanges"))}}/>}
 {warning&&<p role="alert">{warning} <button className="underline" onClick={load}>Tentar novamente</button></p>}
 {ready&&<div className="grid grid-cols-2 xl:grid-cols-5 gap-3">{[['Pendentes',list.filter(x=>x.status==='Pendente').length],['Aguardando fornecedor',pending.filter(x=>x.status!=='Pendente').length],['Concluídas',list.filter(x=>x.status==='Concluída').length],['Recusadas',list.filter(x=>x.status==='Recusada').length],['Valor em aberto',money(total(pending))]].map(([title,v])=><div className="panel" key={title}><p className="small">{title}</p><strong className="text-xl">{v}</strong></div>)}</div>}
 {pending.some(threshold)&&<button className="text-amber-400 underline text-left" onClick={()=>{T('Alertas');S('');U('')}}>Aguardando resolução · {[7,15,30].map(n=>pending.filter(x=>threshold(x)===n).length+' com '+n+'+ dias').join(' · ')}</button>}
 {error&&!form&&<p role="alert">{error}</p>}
 {form&&<form ref={editor} className="panel scroll-mt-28 space-y-4" onSubmit={e=>{e.preventDefault();mutate(form)}}>
 <h3 className="font-semibold">{form.id?'Editar troca':'Nova troca'}</h3>
 {!form.origin&&!form.pickup_id&&<><div className="flex flex-wrap gap-2"><input className="field flex-1 min-w-0" placeholder="Buscar nome, código ou EAN" aria-label="Buscar produto" value={search} onChange={e=>Q(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(search.trim())scan(search.trim())}}}/><button type="button" className="secondary flex items-center gap-2" onClick={()=>C(!camera)}><Camera size={17}/>Ler código</button></div>
 {camera&&visible&&<Scanner found={scan} close={()=>C(false)}/>}
 {search&&<div className="max-h-52 overflow-auto">{matches.map(x=><button type="button" key={x.id} className="block text-left w-full p-2 hover:bg-[var(--nx-field)]" onClick={()=>{F({...form,...product(x)});Q('');E('')}}>{x.code} · {x.name} · {x.barcode}</button>)}{!matches.length&&'Sem correspondência. Preencha os campos abaixo.'}</div>}</>}
 <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
 {field('product','Produto','text',{required:true,readOnly:!!form.origin})}
 {field('code','Código')}{field('barcode','Código de barras')}
 {field('supplier','Fornecedor','text',{required:true,list:'exchange-suppliers'})}
 <datalist id="exchange-suppliers">{suppliers.map(x=><option key={x}>{x}</option>)}</datalist>
 {field('qty','Quantidade','number',{min:.001,step:.001,required:true})}
 {field('cost','Custo unitário (R$)','number',{min:0,step:.0001,required:true})}
 {field('requested','Data da solicitação','date',{required:true,max:today()})}
 {field('invoice','Nota fiscal')}{field('batch','Lote')}{field('expiry','Vencimento','date')}
 {field('reason','Motivo','text',{required:true,list:'exchange-reasons'})}
 <datalist id="exchange-reasons">{['Avaria','Vencido','Próximo ao vencimento','Defeito','Entrega incorreta'].map(x=><option key={x}>{x}</option>)}</datalist>
 <label className="text-sm">Situação<select className="field mt-1 w-full" disabled={!!form.return_id} value={form.status} onChange={e=>F({...form,status:e.target.value})}>{statuses.filter((x,i)=>!form.pickup_id||i>=2).map(x=><option key={x}>{x}</option>)}</select></label>
 {form.status==='Concluída'&&<><label className="text-sm">Forma de recuperação<select className="field mt-1 w-full" disabled={!!form.return_id} required value={form.resolution||''} onChange={e=>F({...form,resolution:e.target.value,recovered:form.recovered||Number((form.qty*form.cost).toFixed(2))})}><option value="">Selecione</option>{solutions.map(x=><option key={x}>{x}</option>)}</select></label>{field('recovered','Valor recuperado (R$)','number',{min:0,step:.01,required:true})}</>}
 </div>
 <label className="block text-sm">Observações<textarea className="field mt-1 w-full" value={form.notes||''} onChange={e=>F({...form,notes:e.target.value})}/></label>
 <label className="block text-sm">Foto do produto<input className="field w-full mt-1" type="file" accept="image/*" disabled={busy} onChange={e=>image(e.target.files[0])}/></label>
 {photo===undefined&&form.has_photo&&<button className="secondary" type="button" disabled={busy} onClick={async()=>{B(true);try{const {data}=await supabase.from('hydra_exchanges').select('photo').eq('company_id',companyId).eq('id',form.id).single();if(data?.photo)P(data.photo);else E('Foto indisponível.')}finally{B(false)}}}>Ver foto salva</button>}
 {photo&&<div><img alt="Produto para troca" className="max-h-72 max-w-full" src={photo}/><button type="button" className="underline" onClick={()=>P(null)}>Remover foto</button></div>}
 <p>Total · {money(form.qty*form.cost)}. O registro não altera o estoque.</p>
 {error&&<p role="alert" className="text-amber-400">{error}</p>}
 <div className="flex flex-wrap gap-2"><button className="primary" disabled={busy||camera}>{busy?'Aguarde…':'Salvar troca'}</button><button disabled={busy} type="button" className="secondary" onClick={()=>begin(null)}>Cancelar</button></div>
 </form>}
 <div className="panel space-y-4">
 <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
 <input className="field w-full" value={term} placeholder="Produto, código, NF ou fornecedor" aria-label="Filtrar trocas" onChange={e=>U(e.target.value)}/>
 <select className="field w-full" value={supplier} aria-label="Filtrar fornecedor" onChange={e=>S(e.target.value)}><option value="">Todos os fornecedores</option>{suppliers.map(x=><option key={x}>{x}</option>)}</select>
 <select className="field w-full" value={filter} aria-label="Filtrar situação" onChange={e=>T(e.target.value)}>{['Abertas','Todas','Alertas',...statuses].map(x=><option key={x}>{x}</option>)}</select>
 <button className="secondary flex items-center gap-2" disabled={!supplier||!rows.length} onClick={()=>{if(!printList(rows,supplier,companyName))E('Permita abrir a janela de impressão.')}}><Printer size={16}/>Imprimir / PDF</button>
 </div>
 <p className="small">Selecione um fornecedor para imprimir as trocas filtradas. Na impressão, escolha Salvar como PDF.</p>
 <p>{rows.length} registros · Total {money(total(rows))} · Recuperado {money(rows.reduce((n,x)=>n+Number(x.recovered),0))}</p>
 {!form&&chosen.length>0&&<div className="flex gap-2 flex-wrap items-center"><button className="primary" disabled={busy||!chosen.every(eligible)||chosen.length>100} onClick={()=>show({items:chosen})}>Registrar {chosen[0].pickup_id?'reposição':'retirada'} · {chosen.length} itens · {chosen[0].supplier}</button><button className="secondary" onClick={()=>select([])}>Limpar seleção</button>{chosen.length>100&&<span>Limite de 100 por comprovante.</span>}</div>}
 {rows.map(x=><article className="border-t border-[var(--nx-line)] py-4 space-y-2" key={x.id}>
 {!form&&open(x)&&<label className="flex gap-2 items-center text-sm"><input type="checkbox" disabled={!eligible(x)} checked={selected.includes(x.id)} onChange={e=>select(e.target.checked?[...selected,x.id]:selected.filter(id=>id!==x.id))}/>Selecionar para {x.pickup_id?'reposição':'retirada'}</label>}
 <div className="flex justify-between flex-wrap gap-2"><strong>{x.code} {x.product}</strong><span className={threshold(x)?'text-amber-400':'font-semibold'}>{x.status}{open(x)?' · '+age(x)+' dias':''}</span></div>
 <p>{x.supplier} · {x.qty} × {money(x.cost)} = {money(x.qty*x.cost)}</p>
 <p className="small">{date(x.requested)} · {x.reason} {x.invoice&&' · NF '+x.invoice} {x.batch&&' · Lote '+x.batch}</p>
 {x.resolution&&<p>{x.resolution} · {money(x.recovered)}</p>}
 {x.pickup_id&&<div className="flex gap-2 flex-wrap"><button className="secondary" onClick={()=>show({id:x.pickup_id})}>Comprovante de retirada</button>{x.return_id&&<button className="secondary" onClick={()=>show({id:x.return_id})}>Comprovante de reposição</button>}</div>}
 <details><summary className="cursor-pointer">Histórico e observações</summary><p>{x.notes}</p>{x.history.map((h,i)=><p className="small" key={i}>{new Date(h.at).toLocaleString('pt-BR')} · {h.status} {h.resolution&&h.resolution+' · '+money(h.recovered)}</p>)}</details>
 <div className="flex flex-wrap gap-2"><button disabled={busy||!!form} className="secondary" onClick={()=>begin({...x})}>{x.has_photo?'Editar / Ver foto':'Editar situação e dados'}</button><button disabled={busy||!!form||!!x.pickup_id} title={x.pickup_id?"Retirada já assinada":""} className="secondary flex gap-2 items-center !text-red-400" onClick={()=>mutate(x,true)}><Trash2 size={15}/>Excluir</button></div>
 </article>)}
 {!rows.length&&<p>{ready?'Nenhuma troca nesta seleção.':'Carregando trocas…'}</p>}
 </div></section>
}
export function ExchangeAlerts({companyId}){
 const [count,set]=useState(0)
 useEffect(()=>{
  let live=true
  async function update(){
   const end=new Date(Date.parse(today())-7*86400000).toISOString().slice(0,10)
   const {count,error}=await supabase.from('hydra_exchanges').select('id',{count:'exact',head:true}).eq('company_id',companyId).in('status',statuses.slice(0,3)).lte('requested',end)
   if(live&&!error)set(count)
  }
  update();const id=setInterval(update,300000)
  window.addEventListener('hydra-exchanges',update)
  return ()=>{live=false;clearInterval(id);window.removeEventListener('hydra-exchanges',update)}
 },[companyId])
 return count?<span title="Trocas abertas há pelo menos 7 dias" className="rounded-full bg-amber-300 text-slate-950 px-2 text-xs">{count}</span>:null
}
