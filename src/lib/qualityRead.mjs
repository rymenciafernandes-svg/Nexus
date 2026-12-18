// A separate frame per file lets cancellation stop the OCR worker as well.
export function readQuality(file,signal,progress){
 return new Promise((resolve,reject)=>{
 const frame=document.createElement('iframe')
 frame.hidden=true
 frame.title='Leitura de boletim'
 const channel=new MessageChannel()
 let idle,total,done=false
 function finish(value,error){
 if(done)return
 done=true
 clearTimeout(idle);clearTimeout(total)
 signal.removeEventListener('abort',cancel)
 channel.port1.close()
 frame.remove()
 if(error)reject(new Error(error));else resolve(value)
 }
 const cancel=()=>finish(null,'Leitura interrompida')
 if(signal.aborted)return cancel()
 signal.addEventListener('abort',cancel)
 const timeout=()=>finish(null,'Tempo de leitura esgotado')
 const reset=()=>{clearTimeout(idle);idle=setTimeout(timeout,15000)}
 reset()
 total=setTimeout(timeout,/\.pdf$/i.test(file.name)?120000:45000)
 channel.port1.onmessage=({data})=>{
 if(data?.progress){reset();progress(data.progress);return}
 if(Array.isArray(data))finish(data)
 else finish(null,data?.error||'Falha no reconhecimento')
 }
 frame.onerror=()=>finish(null,'Leitor indisponível')
 frame.onload=()=>{
 if(done)return
 try{frame.contentWindow.postMessage(file,location.origin,[channel.port2])}catch{finish(null,'Erro ao abrir arquivo')}
 }
 frame.src='/quality-reader.html?v=3'
 document.body.append(frame)
 })
}
