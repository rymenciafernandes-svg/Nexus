import {useEffect,useRef,useState} from 'react'
import {supabase} from '../lib/supabase'

export function NewLocationPassword(){
 return <>
 <label className="block text-sm">Senha da empresa<input className="field w-full mt-1" type="password" name="locationPass" autoComplete="new-password" minLength={8} required/></label>
 <label className="block text-sm">Confirmar senha da empresa<input className="field w-full mt-1" type="password" name="repeatPass" autoComplete="new-password" required/></label>
 <p className="small">Use pelo menos 8 caracteres. Escolha uma senha diferente do seu login pessoal.</p>
 </>
}
export function readNew(form){
 const password=form.elements.locationPass.value
 if(password.trim().length<8||new TextEncoder().encode(password).length>72)throw Error('Use pelo menos 8 caracteres e até 72 bytes.')
 if(password!==form.elements.repeatPass.value)throw Error('As senhas da empresa precisam ser iguais.')
 return password
}
export default function LocationDialog({target,settings,cancel,accept}){
 const ref=useRef(null)
 const [busy,setBusy]=useState(false),[error,warn]=useState('')
 const setup=!target.locked,change=settings||setup,allowed=!change||['owner','admin'].includes(target.role)
 useEffect(()=>{const d=ref.current;d.showModal();return ()=>d.close()},[])
 async function submit(e){
  e.preventDefault()
  if(busy||!allowed)return
  const f=e.currentTarget
  setBusy(true);warn('')
  try{
   const {data,error}=await supabase.rpc('hydra_enter',{p_id:target.id,p_password:f.elements.currentPass?.value||'',p_new:change?readNew(f):null})
   if(error)throw Error('Não foi possível validar a senha. Tente novamente.')
   if(data!=='ok')throw Error(({wrong:'Senha incorreta.',blocked:'Muitas tentativas. Aguarde 5 minutos.',setup:'Atualize a página para cadastrar a senha.'})[data]||'Acesso indisponível. Confira sua permissão.')
   f.reset();accept(target,change)
  }catch(err){warn(err.message);f.elements.currentPass?.select()}finally{setBusy(false)}
 }
 return <dialog ref={ref} className="panel m-auto w-[min(92vw,420px)] text-[var(--nx-ink)] backdrop:bg-black/70" aria-labelledby="location-title" onCancel={e=>{e.preventDefault();if(!busy)cancel()}}>
 <form onSubmit={submit} className="space-y-4">
 <h2 className="font-bold text-lg" id="location-title">{setup?'Definir senha da empresa':settings?'Alterar senha da empresa':'Trocar de empresa'}</h2>
 <strong className="block break-words">{target.name}</strong>
 {allowed?<>{!setup&&<label className="block text-sm">{settings?'Senha atual':'Senha da empresa de destino'}<input name="currentPass" autoComplete="off" className="field w-full mt-1" type="password" required/></label>}
 {change&&<NewLocationPassword/>}{!settings&&<p className="small">Ao entrar, as abas atuais serão fechadas. Salve suas alterações antes de trocar.</p>}</>:<p>Peça ao proprietário ou administrador para cadastrar a senha da empresa.</p>}
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 <div className="flex flex-wrap justify-end gap-2"><button type="button" className="secondary" disabled={busy} onClick={cancel}>Cancelar</button>
 {allowed&&<button className="primary" disabled={busy}>{busy?'Validando…':settings?'Salvar senha':setup?'Salvar e entrar':'Entrar'}</button>}</div>
 </form></dialog>
}