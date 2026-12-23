const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto')
test('Apps Script confere remetente, assinatura e anexo e impede envio duplo',async()=>{
 const {googleSettings,googleOC}=await import('../src/lib/ocGoogle.mjs')
 assert.equal(googleSettings({}),null)
 assert.throws(()=>googleSettings({OC_GAS_URL:'https://example.com'}))
 const props={OC_GAS_SECRET:'x'.repeat(64)},mail=[]
 const ctx={
 Session:{getEffectiveUser:()=>({getEmail:()=> 'teste@example.org'})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k],setProperty:(k,v)=>props[k]=v,getProperties:()=>props})},
 Utilities:{Charset:{UTF_8:'utf8'},computeHmacSha256Signature:(b,k)=>Array.from(crypto.createHmac('sha256',k).update(b).digest()),base64Decode:b=>Buffer.from(b,'base64'),newBlob:(data,type,name)=>({data,type,name})},
 ContentService:{MimeType:{JSON:1},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},
 LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
 MailApp:{getRemainingDailyQuota:()=>20,sendEmail:m=>mail.push(m)}
 }
 vm.runInNewContext(fs.readFileSync('public/nexus-oc.gs.txt','utf8').replace('SUBSTITUA_PELO_EMAIL_DA_CONTA','teste@example.org'),ctx)
 const settings=googleSettings({OC_GAS_URL:'https://script.google.com/macros/s/example/exec',OC_GAS_SECRET:props.OC_GAS_SECRET,OC_GAS_COMPANY_ID:'abc'})
 const mock=async(url,{body})=>({ok:true,json:()=>ctx.doPost({postData:{contents:body}})})
 assert.equal((await googleOC(settings,{},mock)).saldo,20)
 assert.equal(mail.length,0)
 const message={id:crypto.randomUUID(),to:['a@example.org'],subject:'Ordem de compra',text:'Olá',pdf:{filename:'oc.pdf',content:Buffer.from('%PDF-test').toString('base64')}}
 await assert.rejects(googleOC({...settings,secret:'wrong'},message,mock))
 await googleOC(settings,message,mock)
 await googleOC(settings,message,mock)
 assert.equal(mail.length,1)
 assert.equal(mail[0].attachments[0].data.toString(),'%PDF-test')
 ctx.Session.getEffectiveUser=()=>({getEmail:()=> 'other@example.org'})
 await assert.rejects(googleOC(settings,{},mock))
})
