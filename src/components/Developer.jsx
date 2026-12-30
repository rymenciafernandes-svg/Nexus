import Controls from './DeveloperControls'
import Monitor from './HydraSphere'
import {useState,useEffect} from 'react'
import {supabase} from '../lib/supabase'

const date=v=>v?new Date(v).toLocaleString('pt-BR'):'Sem registro'
const labels={succeeded:'Sucesso',failed:'Falhou',running:'Executando',starting:'Iniciando'}
export default function Developer({names,company,companyForm,rename,allowed}){
 const [data,set]=useState(null),[busy,wait]=useState(true),[revision,reload]=useState(0)
 const [live,presence]=useState(null),[jump,go]=useState(null),[snapshot,save]=useState(null)
 const impact=(key,name)=>{
  if(!live)return 'Presença indisponível. Confira antes de alterar.'
  const viewers=live.filter(u=>u.company===name&&u.module===key)
  return viewers.length?'Em uso recente por '+viewers.map(u=>u.email).join(', '):'Nenhuma presença recente detectada neste módulo.'
 }
 const [tab,choose]=useState('Empresas')
 useEffect(()=>{
  let live=true
  wait(true)
  supabase.rpc('hydra_developer_overview').then(({data,error})=>{if(live){set(error?null:data);wait(false)}},()=>{if(live){set(null);wait(false)}})
  return ()=>{live=false}
 },[revision])
 useEffect(()=>{
  let mounted=true
  async function tick(){
   if(document.hidden)return
   const [a,b]=await Promise.all([supabase.rpc('hydra_developer_overview'),supabase.rpc('hydra_console',{c:company,op:'read',p:{}})])
   if(!mounted)return
   if(a.data)set(a.data)
   if(b.data)save(b.data)
  }
  const id=setInterval(tick,60000)
  return ()=>{mounted=false;clearInterval(id)}
 },[company])
 const companies=data?.companies||[],users=data?.users||[],jobs=data?.jobs||[]
 const failures=jobs.filter(j=>j.active&&j.status==='failed').length
 return <section className="space-y-4 min-w-0">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <div><p className="small tracking-widest">SISTEMA / ACESSO EXCLUSIVO</p><h2 className="text-2xl font-bold">HYDRA Developer</h2>
   {data&&<p className="small">Consulta em {date(data.checked)}</p>}</div>
   <button className="secondary" disabled={busy} onClick={()=>reload(x=>x+1)}>{busy?'Consultando…':'Atualizar'}</button>
  </div>
  {!busy&&!data&&<p role="alert">Painel indisponível. Verifique o acesso e tente novamente.</p>}
  {data&&<>
   <Monitor save={save} snapshot={snapshot} allowed={allowed} go={go} live={live} update={presence} revision={revision} company={company} companies={companies} users={users} jobs={jobs} names={names}/>
   <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
    {[['Empresas',companies.length],['Usuários',users.length],['Automações ativas',jobs.filter(j=>j.active).length],['Banco de dados',data.size]].map(([name,value])=><div className="card p-4" key={name}><p className="small">{name}</p><strong className="text-xl">{value}</strong></div>)}
   </div>
   <Controls jump={jump} impact={impact} onSnapshot={save} company={company} companyForm={companyForm} rename={rename} names={names} allowed={allowed}/>
   {failures>0&&<button className="text-amber-400 text-left" onClick={()=>choose('Automações')}>Falhas na última execução de {failures} automação(ões) · Ver detalhes</button>}
   <div className="flex gap-2 flex-wrap">{['Empresas','Usuários','Automações'].map(t=><button key={t} aria-pressed={tab===t} className={tab===t?'primary':'secondary'} onClick={()=>choose(t)}>{t}</button>)}</div>
   <div className="card p-4 divide-y divide-[var(--nx-line)]">
    {(tab==='Empresas'?companies.map(c=>[c.name,'Criada em '+date(c.created),c.members+' vínculos']):tab==='Usuários'?users.map(u=>[u.email,u.companies,'Último login · '+date(u.last)]):jobs.map(j=>[j.name,'Última execução · '+date(j.last),j.active?labels[j.status]||j.status||'Sem registro':'Pausada'])).map(([title,detail,status],i)=><div key={i} className="py-3 flex flex-wrap justify-between items-center gap-2 break-words"><div className="min-w-0"><strong>{title}</strong><p className="small">{detail}</p></div><span className={status==='Falhou'?'text-red-400':'text-sm'}>{status}</span></div>)}
   </div>
  </>}
 </section>
}
