import {useEffect,useRef,useState} from 'react'
import {supabase} from '../lib/supabase'

export function usePresence(uid,company,active){
 useEffect(()=>{
  if(!uid||!company)return
  let last=Date.now(),sent=0
  function ping(){
   if(document.hidden||!document.hasFocus())return
   sent=Date.now()
   supabase.rpc('hydra_signal',{p_company:company,p_module:active,p_engaged:sent-last<60000}).then(()=>{},()=>{})
  }
  function interact(){last=Date.now();if(last-sent>15000)ping()}
  const events=['pointerdown','keydown','scroll','focus']
  events.forEach(k=>window.addEventListener(k,interact,true))
  const timer=setInterval(ping,15000)
  ping()
  return ()=>{clearInterval(timer);events.forEach(k=>window.removeEventListener(k,interact,true))}
 },[uid,company,active])
}

const clamp=z=>Math.max(.55,Math.min(3,z))
const initial=()=>({yaw:0,tilt:.23,z:1})
function Globe({nodes,selected,pick}){
 const canvas=useRef(),cam=useRef(initial()),info=useRef(),[paused,pause]=useState(false)
 info.current={nodes,selected,pick,paused}
 useEffect(()=>{
  const el=canvas.current,c=el.getContext('2d')
  if(!c)return
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)pause(true)
  let w,h,frame,last=0,hits=[],dragged=false,phase=0
  const fingers=new Map(),tau=Math.PI*2
  function resize(){
   w=el.clientWidth;h=el.clientHeight
   const d=Math.min(devicePixelRatio,2)
   el.width=w*d;el.height=h*d;c.setTransform(d,0,0,d,0,0)
  }
  const ro=new ResizeObserver(resize);ro.observe(el);resize()
  function draw(now){
   frame=requestAnimationFrame(draw)
   if(now-last<40||!w||!h)return
   const dt=Math.min(100,now-last);last=now
   const {nodes,selected,paused}=info.current
   const a=cam.current
   if(!paused&&!fingers.size){phase+=dt*.00033;a.yaw+=dt*.00012}
   const R=Math.min(w*.39,h*.35)*a.z,cy=h*.47,ct=Math.cos(a.tilt),st=Math.sin(a.tilt)
   c.clearRect(0,0,w,h)
   c.save();c.translate(w/2,cy)
   function pos(t,b,r=R){
    const x=Math.sin(t)*Math.cos(b),y=Math.sin(b),z=Math.cos(t)*Math.cos(b)
    return [x*r,(y*ct-z*st)*r,z*ct+y*st]
   }
   c.lineWidth=.8
   for(let k=0;k<23;k++){
    c.beginPath()
    for(let x=-w/2;x<=w/2+4;x+=5){
     const y=h*.29+Math.sin(x*.012+phase*3+k*.095)*23+Math.cos(x*.023-phase*2+k*.06)*10+k*1.4
     c.lineTo(x,y)
    }
    c.strokeStyle='rgba(49,202,255,'+(.05+k*.006)+')';c.stroke()
   }
   const glow=c.createRadialGradient(0,0,0,0,0,R*1.35)
   glow.addColorStop(0,'#010b17');glow.addColorStop(.68,'#053344de');glow.addColorStop(.75,'#057a9138');glow.addColorStop(1,'#00142200')
   c.fillStyle=glow;c.fillRect(-w/2,-cy,w,h)
   const fs=Math.min(17,Math.max(7,R*.055))
   c.font='bold '+fs+'px monospace';c.textAlign='center';c.textBaseline='middle'
   for(let j=-15;j<=15;j++){
    const b=j*Math.PI/32,n=Math.max(3,Math.round(29*Math.cos(b)))
    for(let i=0;i<n;i++){
     const t=i*tau/n+a.yaw+j*.071,[x,y,z]=pos(t,b)
     if(z<-.15)continue
     c.save();c.translate(x,y);c.rotate(Math.atan2(Math.sin(t)*st,Math.cos(t)))
     c.scale(Math.max(.14,Math.abs(Math.cos(t))),1)
     c.fillStyle='rgba(145,248,255,'+(.23+z*.65)+')'
     c.fillText(((i*37+j*17+600)%153+0.13).toFixed(2),0,0);c.restore()
    }
   }
   for(let k=0;k<5;k++){
    c.beginPath()
    for(let i=0;i<=180;i++){
     const t=tau*i/180
     c.lineTo(Math.cos(t)*R*(1.22+k*.047),R*(Math.sin(t)*.29+Math.cos(t)*.15+.05*Math.sin(t*5+phase*4+k*.45)))
    }
    c.strokeStyle=k===2?'#7cf9ff99':'#36d9ff48';c.stroke()
   }
   hits=[]
   nodes.forEach((node,i)=>{
    const [x,y,z]=pos(i*2.4+a.yaw,Math.asin(1-2*(i+.5)/nodes.length),R*1.03)
    const on=node.id===selected
    c.save();c.translate(x,y);c.globalAlpha=on?1:z<0?.58:1
    c.fillStyle=node.color;c.strokeStyle=node.color;c.shadowColor=node.color;c.shadowBlur=12
    c.beginPath();c.arc(0,0,on?6:4,0,tau);c.fill()
    c.beginPath();c.arc(0,0,on?12:8,0,tau);c.stroke()
    if(on){
     c.shadowBlur=0;c.globalAlpha=1;c.font='bold 12px sans-serif'
     const title=node.name.length>25?node.name.slice(0,24)+'…':node.name
     const width=c.measureText(title).width+18
     const center=Math.max(-w/2+width/2+6,Math.min(w/2-width/2-6,x))-x
     const top=y+cy<65?19:-42
     c.fillStyle='#04101bf5';c.fillRect(center-width/2,top,width,23)
     c.fillStyle=node.color;c.fillText(title,center,top+12)
    }
    c.restore();hits.push({x:x+w/2,y:y+cy,id:node.id})
   })
   c.restore()
  }
  function wheel(e){e.preventDefault();cam.current.z=clamp(cam.current.z*Math.exp(-e.deltaY*.001))}
  function down(e){el.setPointerCapture(e.pointerId);if(!fingers.size)dragged=false;fingers.set(e.pointerId,e)}
  function move(e){
   const p=fingers.get(e.pointerId);if(!p)return
   const dx=e.clientX-p.clientX,dy=e.clientY-p.clientY
   if(!dragged&&Math.hypot(dx,dy)<3)return
   dragged=true
   const other=[...fingers.values()].find(q=>q.pointerId!==e.pointerId)
   if(other){
    const dist=v=>Math.max(1,Math.hypot(other.clientX-v.clientX,other.clientY-v.clientY))
    cam.current.z=clamp(cam.current.z*dist(e)/dist(p))
   }else{cam.current.yaw+=dx*.008;cam.current.tilt=Math.max(-1.4,Math.min(1.4,cam.current.tilt-dy*.008))}
   fingers.set(e.pointerId,e)
  }
  function up(e){
   fingers.delete(e.pointerId)
   if(dragged||e.type!=='pointerup')return
   const b=el.getBoundingClientRect()
   const dist=p=>Math.hypot(p.x-e.clientX+b.left,p.y-e.clientY+b.top)
   const hit=hits.sort((a,b)=>dist(a)-dist(b))[0]
   if(hit&&dist(hit)<22)info.current.pick(hit.id)
  }
  const events={wheel,pointerdown:down,pointermove:move,pointerup:up,pointercancel:up}
  Object.entries(events).forEach(([k,f])=>el.addEventListener(k,f,{passive:false}))
  frame=requestAnimationFrame(draw)
  return ()=>{ro.disconnect();cancelAnimationFrame(frame);Object.entries(events).forEach(([k,f])=>el.removeEventListener(k,f))}
 },[])
 return <div className="relative min-w-0" style={{height:'clamp(350px,53vh,620px)',background:'radial-gradient(ellipse,#052034,#020810 75%)'}}>
  <canvas ref={canvas} aria-label="Esfera interativa. Selecione também pela lista." style={{width:'100%',height:'100%',touchAction:'none',cursor:'grab'}}/>
  <div className="absolute top-4 left-4 text-xs tracking-widest text-cyan-200">HYDRA / 3D</div>
  <div className="absolute bottom-3 inset-x-0 flex justify-center gap-1 text-white">{[['−',()=>cam.current.z=clamp(cam.current.z/1.2)],['+',()=>cam.current.z=clamp(cam.current.z*1.2)],['Centralizar',()=>cam.current=initial()],[paused?'Girar':'Pausar',()=>pause(!paused)]].map(([name,fn])=><button className="rounded-lg border border-cyan-900 bg-slate-950 px-3 py-2 text-sm" key={name} onClick={fn}>{name}</button>)}</div>
 </div>
}

export default function Monitor({companies,jobs,users,names,live,update,go,snapshot,allowed,revision,company,save}){
 const [search,find]=useState(''),[mode,choose]=useState('Presença'),[selected,pick]=useState('')
 useEffect(()=>{
  let mounted=true,busy=false
  async function read(){
   if(document.hidden||busy)return
   busy=true
   try{const {data,error}=await supabase.rpc('hydra_live');if(mounted)update(error?null:data)}
   catch{if(mounted)update(null)}finally{busy=false}
  }
  if(revision)supabase.rpc('hydra_console',{c:company,op:'read',p:{}}).then(r=>{if(mounted&&r.data)save(r.data)})
  read();const t=setInterval(read,10000)
  document.addEventListener('visibilitychange',read)
  return ()=>{mounted=false;clearInterval(t);document.removeEventListener('visibilitychange',read)}
 },[revision,company])
 const time=v=>v?new Date(v).toLocaleString('pt-BR'):'Sem registro'
 const local=(live||[]).filter(u=>u.company===snapshot?.name)
 const modules=Object.keys(names).filter(k=>allowed(k)&&!['home','settings','schedules-folder','developer'].includes(k))
 const errors=new Map()
 for(const e of snapshot?.events||[]){
  if(e.action!=='Erro'||Date.now()-Date.parse(e.happened)>86400000)continue
  const k=e.detail.module
  if(!errors.has(k))errors.set(k,{n:0,last:e.happened,kind:e.detail.kind})
  errors.get(k).n++
 }
 const bad=jobs.filter(j=>j.active&&j.status==='failed')
 const groups={
  'Alertas':[
   ...bad.map(j=>[j.name,'Última execução falhou','Automação geral · '+time(j.last),'#ff8080','Diagnóstico']),
   ...Array.from(errors,([k,e])=>[names[k]||k,e.n+' erro(s) em 24 h · '+e.kind,snapshot.name+' · '+time(e.last),'#ffb467','Diagnóstico',k])
  ],
  'Módulos':modules.map(k=>{
   const people=local.filter(u=>u.module===k)
   const state=snapshot?.modules[k]||'on'
   const status={on:'Disponível',off:'Oculto',maintenance:'Manutenção',preview:'Em teste'}[state]
   return [names[k],(snapshot?status:'Carregando')+' · '+(live&&snapshot?people.length+' em uso recente':'Presença indisponível'),[snapshot?.name,...people.map(u=>u.email),errors.has(k)?errors.get(k).n+' erro(s) em 24 h':''].filter(Boolean).join(' · '),errors.has(k)?'#ff8080':state!=='on'?'#fcc969':people.length?'#44efbc':'#78a8bd','Módulos',k,people.length]
  }).sort((a,b)=>b[6]-a[6]),

  'Presença':(live||[]).map(u=>[u.email,names[u.module]||u.module,u.company+' · '+(u.engaged?'Interação recente':'Sem interação há 1 min')+' · '+time(u.seen),u.engaged?'#44efbc':'#fcc969',u.company===snapshot?.name&&modules.includes(u.module)?'Módulos':null,u.module]),
  'Empresas':companies.map(c=>[c.name,c.members+' vínculos','Criada em '+time(c.created)]),
  'Usuários':users.map(u=>[u.email,u.companies,'Último login · '+time(u.last)]),
  'Automações':jobs.map(j=>[j.name,j.active?({succeeded:'Sucesso',running:'Executando',failed:'Falha'}[j.status]||j.status||'Sem registro'):'Pausada',time(j.last),!j.active?'#8793a0':j.status==='failed'?'#ff8080':'#86dfff','Diagnóstico'])
 }
 const norm=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 const nodes=groups[mode].map(([name,sub,detail,color,tab,module],i)=>({id:mode+(module||'')+name+(mode==='Empresas'?i:''),name,sub,detail,tab,module,color:color||'#88eaff'})).filter(n=>norm([n.name,n.sub,n.detail].join(' ')).includes(norm(search.trim())))
 const current=nodes.find(n=>n.id===selected)||nodes[0]
 return <div style={{background:'#04101b',border:'1px solid #174152',borderRadius:18,overflow:'hidden',color:'#daeffa'}}>
  <div className="flex flex-wrap gap-2 p-3">{Object.keys(groups).map(m=><button key={m} onClick={()=>{choose(m);pick('');find('')}} className="rounded-lg px-3 py-2 text-sm" style={{background:mode===m?'#9af5ff':m==='Alertas'&&groups[m].length?'#702634':'#0b2130',color:mode===m?'#051319':'#ceeafa'}}>{m} · {m==='Presença'&&!live?'—':groups[m].length}</button>)}</div>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,340px),1fr))'}}>
   <Globe nodes={nodes} selected={current?.id} pick={pick}/>
   <div className="p-4 min-w-0">
    <div className="flex items-center gap-2 mb-3"><input type="search" value={search} onChange={e=>find(e.target.value)} className="min-w-0 w-full p-2 text-sm rounded-lg bg-slate-950 border border-cyan-900 text-white" aria-label={'Pesquisar em '+mode} placeholder={'Pesquisar em '+mode}/><span className="text-xs text-cyan-200">{nodes.length}/{groups[mode].length}</span></div>
    {current?<div aria-live="polite" className="break-words mb-4"><strong>{current.name}</strong><p style={{color:current.color}}>{current.sub}</p><p className="text-xs mt-2">{current.detail}</p>
    {current.tab&&<button className="mt-2 text-sm underline text-cyan-200" onClick={()=>go({tab:current.tab,module:current.module,name:current.name})}>{current.tab==='Módulos'?'Configurar módulo':'Abrir diagnóstico'}</button>}
    </div>:<p>{search?'Nenhum resultado para a busca.':mode==='Alertas'?(snapshot?'Nenhuma falha encontrada no recorte.':'Consultando erros…'):mode==='Presença'&&!live?'Sem sinal de presença':'Nenhum registro recente.'}</p>}
    <div style={{maxHeight:'29vh',overflowY:'auto'}}>{nodes.map(n=><button key={n.id} onClick={()=>pick(n.id)} style={{borderLeft:'3px solid '+n.color,background:n===current?'#0c3143':'#081b28'}} className="block text-left w-full mb-2 p-3 rounded-lg text-sm break-words">{n.name}<span className="block text-xs text-cyan-200">{n.sub}</span></button>)}</div>
   </div>
  </div>
  <p className="px-3 pt-3 text-xs text-cyan-100">Módulos e erros · {snapshot?.name||'Empresa ativa'} · Últimos 100 eventos, até 24 h. Automações gerais · Última execução. Atualização a cada minuto.</p>
  <p className="p-3 text-xs text-slate-300">Arraste para girar. Use a roda ou dois dedos para ampliar. Os números são visuais. Os pontos representam os registros da lista.</p>
  <p className="px-3 pb-3 text-xs text-slate-300">Presença atualizada a cada 10 s · Última janela em foco por conta nos últimos 45 s. Em tela dividida, aparece o módulo principal.</p>
 </div>
}
