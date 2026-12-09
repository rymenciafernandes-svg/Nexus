import {useEffect,useState} from 'react';
import {LockKeyhole} from 'lucide-react';
import NexusDesktop from './NexusDesktop';
import NexusOffice,{officeApps} from './NexusOffice';
import NexusEngine from './NexusEngine';
import {WorkspaceFiles} from './os/WorkspaceFiles';
import {workspace,signal} from '../lib/workspace';

export default function NexusExperimental({mode,companyId,userId,apps,renderApp,visible}) {
 const [grant,setGrant]=useState(null),[pin,setPin]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
   let alive=true,seq=0;
   async function refresh(){const ticket=++seq;try{const result=await workspace(companyId,'status');if(alive&&ticket===seq)setGrant(result.unlocked?result:null)}catch{if(alive)setGrant(null)}}
   const locked=e=>{if(e.detail===companyId){++seq;setGrant(null)}};
   const changed=e=>{if(e.detail===companyId)refresh()};
   refresh();window.addEventListener('nx-workspace-locked',locked);window.addEventListener('nx-gate',changed);window.addEventListener('focus',refresh);
   return ()=>{alive=false;window.removeEventListener('focus',refresh);window.removeEventListener('nx-workspace-locked',locked);window.removeEventListener('nx-gate',changed)};
 },[companyId,userId]);
 useEffect(()=>{if(!grant)return;const t=setTimeout(()=>setGrant(null),Math.max(0,Date.parse(grant.expires)-Date.now()));return ()=>clearTimeout(t)},[grant]);
 async function unlock(e){e.preventDefault();setBusy(true);try{const r=await workspace(companyId,'unlock',{pin});setPin('');if(r.unlocked){setGrant(r);setError('');signal('nx-gate',companyId)}else setError(r.message)}catch(e){setError(e.message)}finally{setBusy(false)}}
 if(!grant)return <form onSubmit={unlock} className="panel max-w-md mx-auto space-y-3"><LockKeyhole/><h2>{mode==='engine'?'Nexus Engine':'Nexus OS'}</h2><label>PIN de acesso<input className="field" type="password" inputMode="numeric" pattern="[0-9]{4}" required maxLength={4} value={pin} onChange={e=>setPin(e.target.value)}/></label><button className="primary" disabled={busy}>Desbloquear</button><p role="alert">{error}</p></form>;
 return <WorkspaceFiles material={grant.localKey} companyId={companyId} userId={userId}><div className="space-y-3"><button className="secondary" onClick={async()=>{try{await workspace(companyId,'lock');signal('nx-workspace-locked',companyId)}catch(e){setError(e.message)}}}>Bloquear</button>{error&&<p role="alert">{error}</p>}{mode==='engine'?<NexusEngine company={companyId} user={userId}/>:<NexusDesktop apps={[...officeApps,...apps]} companyId={companyId} userId={userId} visible={visible} renderApp={(id,v,n)=>id.startsWith('os-')?<NexusOffice id={id} navigate={n}/>:renderApp(id,v,n)}/>}</div></WorkspaceFiles>
}
