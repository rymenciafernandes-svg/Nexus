// A separate frame per file lets cancellation stop the OCR worker as well.
export function readQuality(file,signal,progress,preview=()=>{}){
 return new Promise((resolve,reject)=>{
 const frame=document.createElement('iframe')
 frame.style && (frame.style.cssText='position:fixed;left:-5px;top:0;width:1px;height:1px;border:none;pointer-events:none')
 frame.title='Leitura de boletim'
 const channel=new MessageChannel()
 let idle,total,done=false,partial='',stage='Abertura'
 function finish(value,error){
 if(done)return
 done=true
 clearTimeout(idle);clearTimeout(total)
 signal.removeEventListener('abort',cancel)
 channel.port1.close()
 frame.remove()
 if(error&&partial&&!signal.aborted){
 const pages=[partial]
 pages.warning=error+' · Resultado parcial. Confira os campos ausentes.'
 resolve(pages)
 }else if(error)reject(new Error(error));else resolve(value)
 }
 const cancel=()=>finish(null,'Leitura interrompida')
 if(signal.aborted)return cancel()
 signal.addEventListener('abort',cancel)
 const timeout=()=>finish(null,'Tempo esgotado em '+stage)
 const reset=()=>{clearTimeout(idle);idle=setTimeout(timeout,35000)}
 reset()
 total=setTimeout(timeout,/\.pdf$/i.test(file.name)?180000:75000)
 channel.port1.onmessage=({data})=>{
 if(data?.previews)preview(data.previews)
 if(data?.progress){if(data.partial)partial=data.partial;stage=data.progress;reset();progress(stage);return}
 if(Array.isArray(data))finish(data)
 else finish(null,data?.error||'Falha no reconhecimento')
 }
 frame.onerror=()=>finish(null,'Leitor indisponível')
 frame.onload=()=>{
 if(done)return
 try{frame.contentWindow.postMessage(file,location.origin,[channel.port2])}catch{finish(null,'Erro ao abrir arquivo')}
 }
 frame.src='/quality-reader.html?v=10'
 document.body.append(frame)
 })
}
