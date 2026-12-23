import {useEffect,useRef,useState} from 'react'
import {supabase} from '../lib/supabase'
import {reviewNumbers,withVisualDefaults,visualDifferences,changeFuel,withHandwriting,modelColors,fields,fuels,station,defaults,applies,fixed,printForm,extract,sheets} from '../lib/quality.mjs'

import {readQuality} from '../lib/qualityRead.mjs'
function reviewPass(job,pass,signal){
 return new Promise(resolve=>{
 let worker
 function finish(result){
 clearTimeout(timer)
 signal.removeEventListener('abort',stop)
 worker?.terminate()
 resolve(result)
 }
 const stop=()=>finish(null)
 const timer=setTimeout(stop,5000)
 signal.addEventListener('abort',stop,{once:true})
 try{
 worker=new Worker('/quality-ink.js?v=5')
 worker.onmessage=e=>finish(e.data)
 worker.onerror=stop
 worker.onmessageerror=stop
 worker.postMessage({pixels:job.pixels,scan:job.scan,pass})
 }catch{stop()}
 })
}
function fit(frame){
 const doc=frame.contentDocument
 for(const page of doc.querySelectorAll('section')){
 page.style.zoom=1
 const height=page.lastElementChild.getBoundingClientRect().bottom-page.getBoundingClientRect().top
 page.style.zoom=Math.min(1,(page.offsetHeight-36)/height)
 }
}
export default function Quality({companyId}){
 const [config,C]=useState(defaults)
 const [rows,R]=useState([]),[limit,L]=useState(6),[msg,M]=useState(''),[history,H]=useState([]),[busy,B]=useState(true),[ready,D]=useState(false)
 const clips=useRef(new Map())
 const photos=useRef(new Map())
 useEffect(()=>()=>{for(const url of photos.current.values())URL.revokeObjectURL(url)},[])
 const needsReview=!ready&&rows.some(r=>r.suggested?.length)
 const pending=rows.some(r=>r.vibra&&(r.p<0||[0,1,6,14].some(k=>!r.v[k].trim())))
 const frame=useRef(),reader=useRef(),seen=useRef(new Set())
 const payload={rows,config,limit},html=printForm(payload)
 async function refresh(){
 const {data,error}=await supabase.from('nexus_quality_forms').select('id,created_at,payload').eq('company_id',companyId).order('created_at',{ascending:false}).limit(100)
 if(error)M('Não foi possível carregar o histórico.');else H(data)
 }
 useEffect(()=>{
 let live=true
 refresh()
 supabase.from('nexus_quality_defaults').select('config').eq('company_id',companyId).maybeSingle().then(({data,error})=>{
 if(!live)return
 if(data?.config)C(data.config)
 if(error)M('Confira os dados do posto. Não foi possível carregar os padrões.')
 B(false)
 })
 return ()=>{live=false;reader.current?.abort()}
 },[companyId])
 function fresh(p,v={},source=''){
 return withVisualDefaults({p,source,v:fields.map((_,i)=>v[i]??(fixed.includes(i)?config[i+3]:''))})
 }
 function update(next){D(false);R(next);M('')}
 async function upload(files){
 if(!files.length||reader.current)return
 const controller=new AbortController()
 reader.current=controller
 B(true);D(false)
 const jobs=[],notes=[],next=[...rows]
 try{
 for(const f of files){
 if(controller.signal.aborted)break
 const status=label=>M((files.indexOf(f)+1)+'/'+files.length+' · '+f.name+' · '+label)
 status('Preparando arquivo')
 const previews=[]
 const imageFile=f.type.startsWith('image/')
 function attach(row,i){
 if(!imageFile&&!previews[i])return
 row.photoId=crypto.randomUUID()
 if(imageFile)photos.current.set(row.photoId,URL.createObjectURL(f))
 if(previews[i]){
 const {pixels,...clip}=previews[i]
 clips.current.set(row.photoId,clip)
 if(pixels){
 const initial={nf:row.v[6],q:row.v[0].replace(/\./g,'')}
 jobs.push({index:next.length,pixels,scan:clip.scan,reads:[initial]})
 row.v[6]=''
 row.v[0]=''
 row.suggested=[]
 }
 }
 }
 const fallback=i=>{
 const row=fresh(-1,{},i===undefined?f.name:f.name+' · pág. '+(i+1))
 row.vibra=true
 attach(row,i??0)
 next.push(row)
 }
 try{
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer()))).join('.')
 if(seen.current.has(hash)){notes.push(f.name+' já foi lido.');continue}
 const pages=await readQuality(f,controller.signal,status,(data,i)=>{previews[i]=data})
 if(pages.warning)notes.push(pages.warning)
 let count=0
 pages.forEach((text,i)=>{
 let items
 try{items=extract(text)}catch{notes.push(f.name+' pág. '+(i+1)+' com dados ambíguos. Lance os itens dessa página manualmente.');fallback(i);return}
 if(!items.length){notes.push(f.name+' pág. '+(i+1)+' sem combustível identificado.');fallback(i);return}
 for(const result of items){
 const item=withHandwriting(result,previews[i]?.ink)
 const row=fresh(item.p,item.v,f.name+' · pág. '+(i+1))
 row.suggested=item.suggested
 if(item.vibra){
 row.vibra=true
 attach(row,i)
 }
 next.push(row);count++}
 })
 if(count)seen.current.add(hash)
 else if(!pages.length)fallback()
 }catch(error){fallback();notes.push(f.name+' · '+error.message+'. Preencha o item manualmente.')}
 }
 for(let pass=1;pass<=3;pass++){
 for(const job of jobs){
 if(controller.signal.aborted)break
 M('Revisão '+pass+'/3 · N e Q · '+next[job.index].source)
 job.reads.push(await reviewPass(job,pass,controller.signal))
 if(pass===3)job.pixels=null
 }
 }
 for(const job of jobs)next[job.index]=reviewNumbers(next[job.index],job.reads)
 for(const row of next.slice(rows.length)){
 if(!row.vibra)continue
 const missing=[!row.v[6]&&'N (nota fiscal)',!row.v[0]&&'Q (litros)'].filter(Boolean)
 if(missing.length)notes.push(row.source+' · Confira e preencha '+missing.join(' e ')+'.')
 }
 R(next);M([next.length-rows.length+' itens abertos. Confira cada valor com o original.',...notes].join(' '))
 }finally{reader.current=null;B(false)}
 }
 async function retry(index){
 const original=rows[index],url=photos.current.get(original.photoId)
 if(!url||reader.current)return
 const controller=new AbortController()
 reader.current=controller;B(true);D(false)
 try{
 const blob=await (await fetch(url)).blob()
 const file=new File([blob],'boletim.jpg',{type:blob.type})
 let ink
 const pages=await readQuality(file,controller.signal,M,({pixels,...data})=>{ink=data.ink;clips.current.set(original.photoId,data)})
 const found=extract(pages[0])
 if(found.length!==1||found[0].p<0||(original.p>=0&&found[0].p!==original.p)){
 M('Produto não confirmado. Os dados foram mantidos.');return
 }
 const item=withHandwriting(found[0],ink),added=[],suggested=[...(original.suggested||[])]
 const fromModel=[...(original.fromModel||[])]
 const v=original.v.map((value,k)=>{
 if(!item.v[k]||(value.trim()&&!fromModel.includes(k)))return value
 if(fromModel.includes(k))fromModel.splice(fromModel.indexOf(k),1)
 if(item.suggested?.includes(k))suggested.push(k)
 added.push(fields[k]);return item.v[k]
 })
 R(rows.map((row,i)=>i===index?withVisualDefaults({...row,p:item.p,v,suggested,fromModel}):row))
 M(added.length?'Preenchido na releitura · '+added.join(', '):'Nenhum novo campo identificado. Os dados foram mantidos.')
 }catch(error){M(error.message+' · Os dados foram mantidos.')}
 finally{reader.current=null;B(false)}
 }
 async function save(){
 B(true)
 try{
 const {error}=await supabase.from('nexus_quality_forms').insert({company_id:companyId,payload:{...payload,rows:rows.map(({photoId,suggested,...row})=>row)}})
 if(error)throw error
 M('Cópia salva no histórico.');await refresh()
 }catch{M('Falha ao salvar. Seus dados continuam na tela.')}finally{B(false)}
 }
 function open(data){
 if(rows.length&&!confirm('Substituir os dados da tela? Salve antes se precisar manter as alterações.'))return
 seen.current.clear();update((data?.rows||[]).map(withVisualDefaults));if(data){C(data.config);L(data.limit===1?1:6)}
 }
 const warnings=rows.flatMap(({v,p,source},i)=>{
 const differences=visualDifferences({p,v})
 const missing=[0,1,6,11,12,14].filter(k=>!v[k].trim()).map(k=>fields[k])
 if(p<0)missing.unshift('Selecione o produto para incluir esta página na prévia')
 if(differences.length)missing.push('Confira '+differences.map(k=>fields[k]).join(' e ')+' com o boletim. Há diferença em relação ao modelo.')
 if(v[6]&&rows.slice(0,i).some(r=>r.p===p&&r.v[6]===v[6]))missing.push('possível NF duplicada')
 return missing.length?['Item '+(i+1)+(source?' · '+source:'')+' • '+missing.join(', ')]:[]
 })
 return <div className="quality space-y-4">
 <style>{'.quality article{border:1px solid #82978d55;border-radius:14px;padding:16px}.quality input:not([type=checkbox]),.quality select,.quality button{background:var(--nx-bg,#151c19);color:inherit;border:1px solid #84998f77;border-radius:9px;padding:10px;min-width:0;max-width:100%}.quality label input:not([type=checkbox]),.quality label select{display:block;width:100%}.quality label{font-size:13px}.quality button.primary{background:var(--nx-accent,#6be4af);color:#091510;font-weight:bold}.quality button:disabled{opacity:.5}.quality summary{cursor:pointer;font-weight:bold}.quality h2{font-weight:bold;font-size:18px}'}</style>

 <article className="space-y-3"><h2>Registro das Análises de Qualidade</h2>
 <p className="small">Leitor 16 · Importe fotos ou PDFs de boletins. A leitura é experimental e requer internet. Confira os dados antes de imprimir. Apenas os campos salvos entram no histórico.</p>
 <input aria-label="Digitalizar documentos" type="file" multiple accept="image/*,application/pdf" disabled={busy} onChange={e=>{upload([...e.target.files]);e.target.value=''}}/>
 {busy&&reader.current&&<button onClick={()=>reader.current?.abort()}>Parar leitura e preencher à mão</button>}
 <details><summary>Dados do posto e padrões para novos itens</summary>
 <div className="grid gap-3 md:grid-cols-2 mt-3">{config.map((v,k)=>k<3||fixed.includes(k-3)?<label key={k}>{station[k]||fields[k-3]}<input disabled={busy} value={v} onChange={e=>{C(config.map((a,j)=>j===k?e.target.value:a));D(false)}}/></label>:null)}</div></details>
 <div className="flex flex-wrap gap-2"><button disabled={busy} onClick={()=>update([...rows,fresh(0)])}>+ Novo recebimento</button><button disabled={busy} onClick={()=>open()}>Limpar itens</button>
 <select disabled={busy} aria-label="Agrupamento" value={limit} onChange={e=>{L(+e.target.value);D(false)}}><option value={6}>Até 6 boletins por produto em cada folha</option><option value={2}>Duas notas por produto com traço</option><option value={1}>Uma nota por produto em cada folha</option></select></div>
 <p role="status">{msg}</p></article>
 {rows.map(({p,v,source,vibra,photoId,suggested,fromModel},i)=><article key={i}><details open><summary>{i+1} · {fuels[p]||'Escolha o produto'} · NF {v[6]||'pendente'} {source}</summary>
 {vibra&&<div className="my-3"><p>Vibra · Confira N (nota fiscal) e Q (litros) com a anotação à mão. A data de coleta usa a emissão. Confira a massa na coluna Resultado.</p>
 {photos.current.has(photoId)&&<button disabled={busy} type="button" onClick={()=>retry(i)}>Reler foto e preencher campos vazios</button>}
 {clips.current.has(photoId)&&<div className="grid gap-3 md:grid-cols-2 my-3">
 <div><b>N e Q · Confira a escrita à mão</b><img src={clips.current.get(photoId).hand} alt="Trecho manuscrito do boletim" style={{width:'100%'}}/></div>
 <div><b>Características · Coluna Resultado</b><img src={clips.current.get(photoId).table} alt="Características, limites e resultados do boletim" style={{width:'100%'}}/></div>
 </div>}
 {photos.current.has(photoId)&&<details open={!clips.current.has(photoId)}><summary>Conferir foto original</summary><div style={{maxHeight:320,overflow:'auto'}}><img src={photos.current.get(photoId)} alt="Boletim enviado" style={{width:'100%'}}/></div></details>}</div>}
 <fieldset disabled={busy} className="grid md:grid-cols-3 gap-3 mt-3 min-w-0">
 <label>Produto<select value={p} onChange={e=>update(rows.map((r,j)=>j===i?changeFuel(r,+e.target.value):r))}><option value={-1} disabled>Selecione o produto</option>{fuels.map((f,j)=><option key={f} value={j}>{f}</option>)}</select></label>
 {[0,1,6,14,11,12,13,15,16,...fixed].map(k=>applies(p,k)?<label key={k}>{vibra&&k===6?'N · Nota fiscal':vibra&&k===0?'Q · Volume (litros)':vibra&&k===1?'Data de emissão (coleta)':fields[k]}{fromModel?.includes(k)&&<span className="ml-2 opacity-80">Do modelo</span>}{visualDifferences({p,v}).includes(k)&&<strong className="ml-2 text-amber-400">Conferir · modelo {k===11?'LII':modelColors[p]}</strong>}{!ready&&suggested?.includes(k)&&<strong className="ml-2 text-amber-400">Conferir manuscrito</strong>}<input style={!ready&&suggested?.includes(k)?{borderColor:'#fbbf24'}:undefined} data-field={k} value={v[k]} placeholder={k===1?'DD/MM/AAAA':k===14?'Conferir no boletim':''} onChange={e=>update(rows.map((r,j)=>j===i?{...r,fromModel:r.fromModel?.filter(n=>n!==k),v:v.map((x,t)=>t===k?e.target.value:x)}:r))}/></label>:null)}
 {p>=0&&(!v[11]?.trim()||!v[12]?.trim())&&<button type="button" onClick={()=>update(rows.map((r,j)=>j===i?withVisualDefaults(r):r))}>Restaurar campos vazios do modelo</button>}
 <button onClick={()=>{seen.current.clear();update(rows.filter((_,j)=>j!==i))}}>Remover item {i+1}</button></fieldset></details></article>)}
 <article className="space-y-3"><h2>Prévia · {sheets(rows,limit).length||1} folha(s) A4</h2>
 <p className="small">Datas diferentes abrem folhas separadas. Nas colunas sem recebimento, o aspecto e a cor são os padrões do modelo. O traço separa os valores de cada nota na ordem de entrada. Reticências indicam um dado ausente. Confira as análises do posto antes de assinar.</p>
 {warnings.map(w=><p key={w} className="text-amber-400">{w}</p>)}
 <div className="overflow-auto"><iframe ref={frame} title="Prévia A4" srcDoc={html} onLoad={()=>fit(frame.current)} style={{width:1130,maxWidth:"none",height:610,border:0}}/></div>
 {pending&&<p>Antes de imprimir, complete produto, N, Q, emissão e massa específica dos boletins Vibra.</p>}
 {rows.some(r=>!r.v[11].trim()||!r.v[12].trim())&&<p>Para imprimir, informe o aspecto e a cor de cada item. Só confirme o modelo se corresponder ao observado.</p>}
 {rows.some(r=>r.fromModel?.length)&&<p className="small">Confira se o aspecto e a cor preenchidos pelo modelo correspondem ao observado.</p>}
 {needsReview&&<p className="text-amber-400">Confira os números destacados com a foto antes de salvar ou imprimir.</p>}
 <label><input type="checkbox" checked={ready} onChange={e=>D(e.target.checked)}/> Conferi os dados, os resultados e as pendências com os documentos originais.</label>
 <div className="flex flex-wrap gap-2"><button disabled={busy||!rows.length||needsReview} onClick={save}>Salvar cópia no histórico</button>
 <button className="primary" disabled={busy||pending||(!ready&&!!rows.length)||rows.some(r=>!r.v[11].trim()||!r.v[12].trim())} onClick={()=>{fit(frame.current);frame.current.contentWindow.print()}}>Imprimir / Salvar PDF</button></div>
 <p role="status">{msg}</p>
 </article>
 <article><details><summary>Histórico · últimas 100 cópias</summary>{history.map(r=><button className="block my-2" key={r.id} disabled={busy} onClick={()=>open(r.payload)}>{new Date(r.created_at).toLocaleString('pt-BR')} · NF {r.payload.rows.map(a=>a.v[6]).join(' / ')}</button>)}</details></article></div>
}
