import {createHmac,randomUUID} from 'node:crypto'
export function googleSettings(env){
 const {OC_GAS_URL:url,OC_GAS_SECRET:secret,OC_GAS_COMPANY_ID:company}=env
 if(!url&&!secret&&!company)return null
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(url)||!secret||secret.length<32||!company)
   throw Error('Configuração do Apps Script incompleta na Vercel.')
 return {url,secret,company}
}
export async function googleOC({url,secret},message={},send=fetch){
 const id=message.id||randomUUID()
 const body=JSON.stringify({...message,id,ts:Date.now(),action:message.id?'send':'check'})
 const sig=createHmac('sha256',secret).update(body).digest('hex')
 const response=await send(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({body,sig}),signal:AbortSignal.timeout(25000)})
 if(!response.ok)throw Error('Apps Script indisponível')
 const result=await response.json()
 if(result.ok!==true||result.id!==id)throw Error('Resposta do Google não confirmada')
 return result
}
