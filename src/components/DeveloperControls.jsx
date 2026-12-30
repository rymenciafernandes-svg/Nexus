import {useState,useEffect,useRef} from 'react'
import {supabase} from '../lib/supabase'

export function useControls(company,active,uid){
 const [state,set]=useState(null)
 useEffect(()=>{
  if(!company||!uid)return
  let live=true,seq=0
  async function read(){
   if(document.hidden)return
   const n=++seq
   const {data,error}=await supabase.rpc('hydra_runtime',{c:company})
   if(live&&n===seq&&!error&&data)set({...data,company,uid})
  }
  read()
  const timer=setInterval(read,30000)
  document.addEventListener('visibilitychange',read)
  window.addEventListener('hydra-config',read)
  return ()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',read);window.removeEventListener('hydra-config',read)}
 },[company,uid])
 useEffect(()=>{
  if(!company||!uid)return
  let last=0
  function incident(e){
   if(Date.now()-last<30000)return
   last=Date.now()
   const k=active.includes('import')?'Importação':!navigator.onLine?'Rede':e.type==='error'?'Interface':'Operação'
   supabase.rpc('hydra_incident',{c:company,m:active,k}).then(()=>{},()=>{})
  }
  window.addEventListener('error',incident)
  window.addEventListener('unhandledrejection',incident)
  return ()=>{window.removeEventListener('error',incident);window.removeEventListener('unhandledrejection',incident)}
 },[company,uid,active])
 return state?.company===company&&state?.uid===uid?state:null
}
const dt=t=>new Date(t).toLocaleString('pt-BR')
const ops={company:'Editar empresa',module:'Alterar módulo',publish:'Publicar aviso',cancel:'Cancelar aviso',Erro:'Erro'}
const modes={on:'Disponível',preview:'Teste exclusivo do desenvolvedor',maintenance:'Manutenção',off:'Oculto'}
function Factor({ready}){
 const [factor,set]=useState(null),[msg,say]=useState(''),[busy,wait]=useState(false)
 async function start(e){
  e.preventDefault();wait(true);say('')
  try{
   const m=supabase.auth.mfa
   if(!factor){
    const list=await m.listFactors()
    if(list.error)throw list.error
    const existing=list.data.totp[0]
    if(existing){set({id:existing.id});return}
    const r=await m.enroll({factorType:'totp',friendlyName:'HYDRA Developer '+Date.now(),issuer:'HYDRA'})
    if(r.error)throw r.error
    set({id:r.data.id,qr:r.data.totp.qr_code})
   }else{
    const code=new FormData(e.currentTarget).get('code')
    const r=await m.challengeAndVerify({factorId:factor.id,code})
    if(r.error)throw r.error
    ready(true)
   }
  }catch{say('Não foi possível validar. Confira o autenticador e tente novamente.')}finally{wait(false)}
 }
 return <form onSubmit={start} className="space-y-3">
 <p className="small">Para editar, use o aplicativo autenticador da sua conta. Se for a primeira vez, escaneie o QR e guarde o acesso ao aplicativo. A confirmação ativa o segundo fator na conta.</p>
 {factor?.qr&&<img src={factor.qr} alt="QR privado de configuração do autenticador" className="w-48 bg-white p-2"/>}
 {factor&&<input className="field" placeholder="Código de 6 dígitos" aria-label="Código do autenticador" autoComplete="one-time-code" name="code" required inputMode="numeric" pattern="[0-9]{6}"/>}
 <button className="primary" disabled={busy}>{factor?'Confirmar código':'Validar segundo fator'}</button>
 {msg&&<p role="alert">{msg}</p>}</form>
}
export default function Controls({company,names,companyForm,rename,allowed,jump,onSnapshot,impact}){
 const [data,set]=useState(null),[tab,choose]=useState('Módulos'),[busy,wait]=useState(false),[msg,say]=useState(''),[aal,ready]=useState(false),[mod,pick]=useState(''),[health,status]=useState('')
 const options=Object.keys(names).filter(k=>allowed(k)&&!['developer','settings','home','schedules-folder'].includes(k))
 const panel=useRef(null)
 const [focus,focusOn]=useState(null)
 useEffect(()=>{
  if(!jump)return
  choose(jump.tab);say('');focusOn(jump.tab==='Diagnóstico'?jump:null)
  if(jump.module&&options.includes(jump.module))pick(jump.module)
  panel.current?.scrollIntoView({behavior:'smooth',block:'start'})
  if(jump.tab==='Diagnóstico')load()
 },[jump])
 const key=mod||options[0]
 async function load(op='read',p={}){
  if(busy)return
  if(op!=='read'&&!window.confirm(ops[op]+' em '+data.name+'?'+(op==='module'?'\n'+names[p.module]+' · '+modes[p.mode]+'\n'+impact(p.module,data.name):'')))return
  wait(true);say('')
  try{
   const r=await supabase.rpc('hydra_console',{c:company,op,p})
   if(r.error)throw r.error
   set(r.data);onSnapshot(r.data)
   if(op!=='read'){
    say('Alteração salva.')
    rename(r.data.name)
    window.dispatchEvent(new Event('hydra-config'))
   }
  }catch(e){say(e.message||'Não foi possível salvar.')}finally{wait(false)}
 }
 useEffect(()=>{load();supabase.auth.mfa.getAuthenticatorAssuranceLevel().then(r=>ready(r.data?.currentLevel==='aal2'))},[])
 const submit=(op,make)=>e=>{e.preventDefault();load(op,make(Object.fromEntries(new FormData(e.currentTarget))))}
 async function probe(){
  status('Verificando…')
  const checks=await Promise.allSettled([fetch('/api/commercial-geography',{cache:'no-store'}).then(async r=>r.ok&&Array.isArray(await r.json())),supabase.rpc('hydra_live').then(r=>!r.error&&Array.isArray(r.data))])
  status(checks.map((r,i)=>(i?'Supabase':'Geografia')+' · '+(r.value?'Disponível':'Sem resposta válida')).join(' / '))
 }
 return <section ref={panel} className="panel space-y-4 min-w-0 scroll-mt-28">
 <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Controles · {data?.name}</h3><button className="secondary" disabled={busy} onClick={()=>load()}>Recarregar</button></div>
 <div className="flex flex-wrap gap-2">{['Módulos','Empresa','Comunicados','Diagnóstico','Acessos','Histórico'].map(t=><button key={t} className={t===tab?'primary':'secondary'} onClick={()=>{choose(t);say('');focusOn(null)}}>{t}</button>)}</div>
 {msg&&<p role="status">{msg}</p>}
 {data&&<>
 {!aal&&<Factor ready={ready}/>}
 {tab==='Módulos'&&<form className="space-y-3" onSubmit={submit('module',v=>({module:key,mode:v.mode}))}>
 <p className="small">Disponibilidade na interface da empresa ativa. O modo de teste aparece só para você. As permissões do banco continuam valendo.</p>
 <select className="field" aria-label="Módulo" value={key} onChange={e=>pick(e.target.value)}>{options.map(id=><option key={id} value={id}>{names[id]} · {modes[data.modules[id]||'on']}</option>)}</select>
 <p role="status" className="text-sm break-words">{impact(key,data.name)}</p>
 <select className="field" key={key+(data.modules[key]||'on')} name="mode" aria-label="Disponibilidade" defaultValue={data.modules[key]||'on'}>{Object.entries(modes).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>
 <button className="primary" disabled={!aal||busy}>Salvar disponibilidade</button></form>}
 {tab==='Empresa'&&<><form className="space-y-3" onSubmit={submit('company',v=>v)}>
 <label>Nome da empresa<input name="name" className="field" minLength={2} maxLength={120} defaultValue={data.name} required/></label>
 <button className="primary" disabled={!aal||busy}>Salvar nome</button></form>
 {aal&&<details><summary>Criar outra empresa</summary>{companyForm}</details>}</>}
 {tab==='Comunicados'&&<>
 <form className="space-y-3" onSubmit={submit('publish',v=>({message:v.message,starts:v.starts?new Date(v.starts).toISOString():null,ends:new Date(v.ends).toISOString()}))}>
 <textarea name="message" className="field" required maxLength={600} placeholder="Aviso interno, manutenção ou novidade"/>
 <div className="grid gap-3 sm:grid-cols-2"><label>Início local (vazio para agora)<input type="datetime-local" className="field" name="starts"/></label><label>Fim local<input type="datetime-local" className="field" name="ends" required/></label></div>
 <button className="primary" disabled={!aal||busy}>Publicar ou agendar</button></form>
 {(data.notices||[]).map(n=><div key={n.id} className="break-words"><p>{n.message}</p><p className="small">{dt(n.starts)} até {dt(n.ends)}</p><button className="secondary" disabled={!aal||busy} onClick={()=>load('cancel',{id:n.id})}>Cancelar aviso</button></div>)}</>}
 {tab==='Acessos'&&<><p className="small">Até 50 sessões disponíveis de contas vinculadas. A data indica o início da sessão no HYDRA, sem identificar a empresa utilizada.</p>{(data.access||[]).map((a,i)=><p key={i} className="break-words">{dt(a.created_at)} · {a.email}</p>)}</>}
 {tab==='Diagnóstico'&&<>
 {focus&&<div className="flex flex-wrap gap-3 items-center"><strong>{focus.name}</strong><button className="secondary" onClick={()=>focusOn(null)}>Mostrar todos</button></div>}
 <button className="secondary" onClick={probe}>Testar APIs</button><p role="status">{health}</p>
 <p>Falhas de automações do sistema e erros não tratados nesta empresa</p>
 {(data.failures||[]).filter(f=>!focus||(!focus.module&&f.jobname===focus.name)).map((f,i)=><p key={i}>{f.jobname} · {dt(f.start_time)}</p>)}
 {!(data.failures?.some(f=>!focus||(!focus.module&&f.jobname===focus.name))||data.events?.some(e=>e.action==='Erro'&&(!focus||e.detail.module===focus.module)))&&<p className="small">Sem falhas registradas no recorte.</p>}</>}
 {['Histórico','Diagnóstico'].includes(tab)&&<>
 {tab==='Histórico'&&<p className="small">Até 100 eventos recentes da empresa. Os textos dos comunicados ficam fora do histórico.</p>}
 {(data.events||[]).filter(e=>tab==='Histórico'||(e.action==='Erro'&&(!focus||e.detail.module===focus.module))).map((e,i)=><div key={i} className="border-b border-[var(--nx-line)] py-2 break-words">
 <strong>{ops[e.action]||e.action}</strong> · {[names[e.detail.module]||e.detail.module,modes[e.detail.mode],e.detail.name,e.detail.kind].filter(Boolean).join(' · ')}
 <p className="small">{dt(e.happened)} · {data.members.find(m=>m.uid===e.actor)?.email||'Conta anterior'}</p></div>)}</>}
 </>}
 </section>
}
