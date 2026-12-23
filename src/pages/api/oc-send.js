import {googleSettings,googleOC} from '../../lib/ocGoogle.mjs';
import {createClient} from '@supabase/supabase-js';
export const config={api:{bodyParser:{sizeLimit:'8mb'}}};
const validEmail=x=>typeof x==='string'&&x.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
export default async function handler(req,res){
 if(req.method!=='POST')return res.status(405).json({error:'Método não permitido'});
 const envioAtivo=false;
 if(!envioAtivo)return res.status(503).json({error:'Envio de ordens de compra pendente de ativação.'});
 const {NEXT_PUBLIC_SUPABASE_URL:url,NEXT_PUBLIC_SUPABASE_ANON_KEY:anon,RESEND_API_KEY:apiKey,OC_FROM_EMAIL:from,SUPABASE_SERVICE_ROLE_KEY:serviceKey}=process.env;
 let gas;try{gas=googleSettings(process.env)}catch(e){return res.status(503).json({error:e.message})}
 if(!url||!anon||!serviceKey||(!gas&&(!apiKey||!validEmail(from))))return res.status(503).json({error:'Configure RESEND_API_KEY, OC_FROM_EMAIL e SUPABASE_SERVICE_ROLE_KEY na Vercel.'});
 const token=(req.headers.authorization||'').match(/^Bearer (.+)$/)?.[1];if(!token)return res.status(401).json({error:'Sessão ausente'});
 const db=createClient(url,anon,{global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false}});
 const admin=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await db.auth.getUser(token);if(authError||!user)return res.status(401).json({error:'Sessão inválida'});
 const {id,confirmar,pdfBase64,pdfName}=req.body||{};
 if(!/^[0-9a-f-]{36}$/i.test(String(id))||confirmar!==true)return res.status(400).json({error:'Confirme o envio de um rascunho válido'});
 let attachment;
 if(pdfBase64!==undefined){
  if(typeof pdfBase64!=='string'||pdfBase64.length>7200000||!/^[A-Za-z0-9+/]*={0,2}$/.test(pdfBase64))return res.status(400).json({error:'PDF inválido ou maior que 5 MB'});
  const file=Buffer.from(pdfBase64,'base64');
  if(file.length<6||file.length>5*1024*1024||file.subarray(0,5).toString()!=='%PDF-')return res.status(400).json({error:'Selecione um PDF válido de até 5 MB'});
  attachment={filename:(String(pdfName||'ordem-de-compra.pdf').replace(/[^\w. -]/g,'').slice(0,100)||'ordem-de-compra.pdf'),content:pdfBase64};
 }
 const {data:rows,error:readError}=await db.from('nexus_oc_dispatches').select('id,company_id,recipient_email,reference,subject,message,status,created_by').eq('id',id).limit(1);
 if(readError)return res.status(403).json({error:'Sem permissão para consultar este envio'});
 const oc=rows?.[0];if(!oc||oc.created_by!==user.id)return res.status(404).json({error:'Rascunho não encontrado'});
 if(oc.status!=='draft')return res.status(409).json({error:'Rascunho já processado. Não é permitido reenviar automaticamente'});
 const recipients=String(oc.recipient_email||'').split(/[;,\n]+/).map(x=>x.trim()).filter(Boolean);if(!recipients.length||recipients.length>20||!recipients.every(validEmail)||new Set(recipients.map(x=>x.toLowerCase())).size!==recipients.length)return res.status(400).json({error:'Informe entre 1 e 20 destinatários válidos e sem duplicidade'});
 if(gas){
  if(oc.company_id!==gas.company)return res.status(403).json({error:'Remetente não configurado para esta empresa.'});
  if(!oc.subject||/[\r\n]/.test(oc.subject)||recipients.some(x=>/[<>]/.test(x)))return res.status(400).json({error:'Confira o assunto e os destinatários.'});
  try{
   const {saldo}=await googleOC(gas);
   if(!Number.isInteger(saldo)||saldo<recipients.length)return res.status(409).json({error:'Cota do Google insuficiente. Rascunho mantido.'});
  }catch{return res.status(503).json({error:'Google não confirmado. Confira a autorização, URL e chave do Apps Script. Rascunho mantido.'})}
 }
 const {data:claimed,error:claimError}=await db.rpc('nexus_oc_claim_send',{p_id:id});
 if(claimError||claimed!==true)return res.status(409).json({error:'Envio já reservado ou não autorizado'});
 try{
  const payload={from,to:recipients,subject:oc.subject,text:oc.message||'Segue a ordem de compra '+oc.reference,...(attachment?{attachments:[attachment]}:{})};
  let data;
  if(gas){
   data=await googleOC(gas,{id,to:recipients,subject:payload.subject,text:payload.text,pdf:attachment});
  }else{
  const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json','Idempotency-Key':id},body:JSON.stringify(payload),signal:AbortSignal.timeout(25000)});
  data=await response.json().catch(()=>({}));
  if(!response.ok){await admin.rpc('nexus_oc_finish_send',{p_id:id,p_success:false});return res.status(502).json({error:'Provedor recusou o envio. Confira o painel do serviço antes de tentar novamente.'})}
  }
  const {error:finishError}=await admin.rpc('nexus_oc_finish_send',{p_id:id,p_success:true});
  if(finishError)return res.status(202).json({warning:'E-mail aceito pelo provedor, mas o registro não foi finalizado. Verifique antes de qualquer reenvio.'});
  return res.status(200).json({ok:true,provider_id:data.id||null});
 }catch(e){return res.status(502).json({error:'Resultado incerto: verifique o provedor antes de tentar novamente. O registro permanece bloqueado para evitar duplicidade.'})}
}
