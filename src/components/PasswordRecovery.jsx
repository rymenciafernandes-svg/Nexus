import {useState} from 'react'
import {supabase} from '../lib/supabase'

export default function PasswordRecovery({mode,email,setEmail,back,account}){
 const [password,P]=useState(''),[repeat,R]=useState(''),[busy,B]=useState(false)
 const [error,E]=useState(''),[done,D]=useState(false)
 const request=mode==='request',invalid=mode==='invalid'||(!request&&!account&&!done)
 async function submit(e){
  e.preventDefault()
  if(busy||done||invalid)return
  E('')
  if(!request&&password!==repeat)return E('As senhas precisam ser iguais.')
  B(true)
  try{
   if(request){
    const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:'https://hydraprojet.vercel.app/'})
    if(error)throw error
   }else{
    const {error}=await supabase.auth.updateUser({password})
    if(error)throw error
    P('');R('')
    await supabase.auth.signOut({scope:'global'}).catch(()=>{})
   }
   D(true)
  }catch(err){
   E(err.status===429?'Muitas tentativas. Aguarde alguns minutos.':request?'Não foi possível solicitar o link. Tente novamente ou procure o administrador.':err.code==='same_password'?'Escolha uma senha diferente da anterior.':err.code==='weak_password'?'Escolha uma senha mais forte.':'Não foi possível salvar. Solicite outro link se ele expirou.')
  }finally{B(false)}
 }
 return <div className="space-y-5">
  <h2 className="text-2xl font-bold">{invalid?'Link inválido ou expirado':done?(request?'Confira seu e-mail':'Senha atualizada'):request?'Recuperar senha':'Criar nova senha'}</h2>
  {invalid?<p>Volte ao login e solicite um novo link.</p>:done?<p role="status">{request?'Se o e-mail estiver cadastrado, você receberá um link para criar outra senha. Confira também a pasta de spam.':'Entre no HYDRA com sua nova senha.'}</p>:
  <form className="space-y-4" onSubmit={submit}>
   {request?<label className="block text-sm">E-mail cadastrado<input className="field w-full mt-2" autoComplete="email" type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>:<>
    <p className="text-sm break-all">{account}</p>
    <label className="block text-sm">Nova senha (mínimo de 8 caracteres)<input className="field w-full mt-2" type="password" minLength={8} autoComplete="new-password" required value={password} onChange={e=>P(e.target.value)}/></label>
    <label className="block text-sm">Confirmar nova senha<input className="field w-full mt-2" type="password" minLength={8} autoComplete="new-password" required value={repeat} onChange={e=>R(e.target.value)}/></label>
   </>}
   {error&&<p role="alert" className="text-red-300">{error}</p>}
   <button className="primary w-full" disabled={busy}>{busy?'Aguarde…':request?'Enviar link de recuperação':'Salvar nova senha'}</button>
  </form>}
  <button type="button" className="text-sm underline" disabled={busy} onClick={back}>Voltar ao login</button>
 </div>
}
