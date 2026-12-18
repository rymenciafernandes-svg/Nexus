// A separate frame per file lets cancellation stop the OCR worker as well.
export function readQuality(file,signal,progress,preview=()=>{}){
 return new Promise((resolve,reject)=>{
 const frame=document.createElement('iframe')
 frame.style && (frame.style.cssText='position:fixed;left:-5px;top:0;width:1px;height:1px;border:none;pointer-events:none')
 frame.title='Leitura de boletim'
 const channel=new MessageChannel()
 const completed=[],failed=[]
 let current=0,count=0
 let idle,total,done=false,partial='',stage='Abertura'
 function finish(value,error){
 if(done)return
 done=true
 clearTimeout(idle);clearTimeout(total)
 signal.removeEventListener('abort',cancel)
 channel.port1.close()
 frame.remove()
 if(error&&(partial||completed.length)&&!signal.aborted){
 const pages=Array.from({length:count||1},(_,i)=>completed[i]??(i===current?partial:''))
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
 if(data?.count){
 count=data.count
 if(current!==data.index){
 current=data.index;partial=''
 clearTimeout(total);total=setTimeout(timeout,90000)
 }
 }
 if(data?.completed!==undefined){
 completed[data.index]=data.completed
 if(data.failed)failed.push(data.index+1)
 reset();return
 }
 if(data?.previews)preview(data.previews,current)
 if(data?.progress){if(data.partial)partial=data.partial;stage=data.progress;reset();progress(stage);return}
 if(Array.isArray(data)){
 if(failed.length)data.warning='Confira as páginas com leitura incompleta · '+failed.join(', ')
 finish(data)
 }
 else finish(null,data?.error||'Falha no reconhecimento')
 }
 frame.onerror=()=>finish(null,'Leitor indisponível')
 frame.onload=()=>{
 if(done)return
 try{frame.contentWindow.postMessage(file,location.origin,[channel.port2])}catch{finish(null,'Erro ao abrir arquivo')}
 }
 frame.src='/quality-reader.html?v=15'
 document.body.append(frame)
 })
}
