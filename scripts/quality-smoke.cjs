const fs=require('node:fs'),path=require('node:path'),http=require('node:http')
const base=fs.mkdtempSync('/tmp/nexus-check-')
require('node:child_process').execFileSync('npm',['install','--prefix',base,'--ignore-scripts','--no-save','--no-audit','--no-fund','@sparticuz/chromium@131.0.1','playwright-core@1.49.1'],{stdio:'inherit'})
process.env.AWS_EXECUTION_ENV="AWS_Lambda_nodejs20.x"
const chrome=require(base+'/node_modules/@sparticuz/chromium')
const {chromium}=require(base+'/node_modules/playwright-core')
const server=http.createServer((req,res)=>{
 const url=req.url.split('?')[0]
 if(url==='/')return res.end('<!doctype html><body></body>')
 const file=url==='/qualityRead.mjs'?'src/lib/qualityRead.mjs':'public'+url
 if(!fs.existsSync(file)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',file.endsWith('js')?'application/javascript':file.endsWith('html')?'text/html':'application/octet-stream')
 fs.createReadStream(file).pipe(res)
})
server.listen(0,'127.0.0.1',async()=>{
 let browser
 try{
 browser=await chromium.launch({args:chrome.args,executablePath:await chrome.executablePath(),headless:true})
 const page=await browser.newPage({viewport:{width:390,height:800},isMobile:true})
 page.on('pageerror',e=>console.log('OCR error',e.message))
 page.on('console',e=>console.log('OCR browser',e.text().slice(0,140)))
 await page.goto('http://127.0.0.1:'+server.address().port)
 const [text]=await page.evaluate(async()=>{
 const {readQuality}=await import('/qualityRead.mjs')
 const c=document.createElement('canvas');c.width=1152;c.height=1536
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,1152,1536);ctx.fillStyle='black';ctx.font='26px sans-serif'
 for(const [s,x,y] of [['VIBRA BOLETIM DE CONFORMIDADE',170,55],['N: 1234567     Q: 5000',390,140],['GASOLINA COMUM C',465,188],['Cor - - Amarelada',180,370],['Massa especifica a 20 C kg/m3 715,0 - 731,3',180,560],['Data de emissão: 14.12.2026',110,1112]])ctx.fillText(s,x,y)
 const f=new File([await new Promise(r=>c.toBlob(r,'image/jpeg'))],'teste.jpg',{type:'image/jpeg'})
 window.testFile=f
 return readQuality(f,new AbortController().signal,m=>console.log(m))
 })
 const {extract}=await import('../src/lib/quality.mjs')
 console.log('OCR smoke',text.slice(0,400),JSON.stringify(extract(text)))
 const item=extract(text)[0]
 if(item?.p!==1||item.v[14]!=='731,3'||item.v[1]!=='14/12/2026')throw Error('Campos ausentes no teste de foto')
 // Exercise the real upload handler and the rendered fields without saving anything.
 const babel=require('next/dist/compiled/babel/core')
 const ui=fs.readFileSync('src/components/Quality.jsx','utf8').replace(/^import .*$/gm,'').replace('export default function Quality','function Quality')
 const script=babel.transformSync(ui,{configFile:false,babelrc:false,presets:[[require('next/dist/compiled/babel/preset-react'),{runtime:'classic'}]]}).code
 await page.addScriptTag({path:'node_modules/react/umd/react.production.min.js'})
 await page.addScriptTag({path:'node_modules/react-dom/umd/react-dom.production.min.js'})
 const lib=fs.readFileSync('src/lib/quality.mjs','utf8').replace(/^export /gm,'')
 await page.addScriptTag({content:`(()=>{
 const {useState,useEffect,useRef}=React
 const supabase={from(){return {select(){return this},eq(){return this},order(){return this},limit:async()=>({data:[]}),maybeSingle:async()=>({data:null})}}}
 ${lib}
 ${fs.readFileSync('src/lib/qualityRead.mjs','utf8').replace('export function','function')}
 ${script}
 const root=document.createElement('div');document.body.append(root)
 ReactDOM.createRoot(root).render(React.createElement(Quality,{companyId:'test'}))
 })()`})
 await page.waitForSelector('input[type=file]:enabled')
 await page.evaluate(()=>{
 const transfer=new DataTransfer()
 transfer.items.add(window.testFile)
 const input=document.querySelector('input[type=file]')
 input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}))
 })
 await page.waitForSelector('input[data-field="14"]',{timeout:80000})
 const readFields=()=>page.evaluate(()=>Object.fromEntries(Array.from(document.querySelectorAll('[data-field]'),input=>[input.dataset.field,input.value])))
 const values=await readFields()
 console.log('Form OCR',JSON.stringify(values))
 if(values[14]!=='731,3'||values[1]!=='14/12/2026'||values[12]!=='AMARELADA')throw Error('Dados não chegaram ao formulário')
 // Different synthetic invoice, with a ruled page and handwritten strokes.
 await page.evaluate(()=>{window.reviewPasses=[];const send=Worker.prototype.postMessage;Worker.prototype.postMessage=function(data,...args){if(data?.pixels)window.reviewPasses.push(data.pass);return send.call(this,data,...args)}})
 await page.evaluate(async()=>{
 const canvas=document.createElement('canvas')
 canvas.width=2160;canvas.height=3840
 const t=canvas.getContext('2d')
 t.scale(3,3);t.fillStyle='white';t.fillRect(0,0,720,1280)
 t.fillStyle='black';t.font='bold 16px sans-serif'
 t.fillText('VIBRA BOLETIM DE CONFORMIDADE',103,212)
 t.font='12px sans-serif'
 t.fillText('GASOLINA COMUM C',250,284)
 for(const y of [289,343,369,841])t.fillRect(66,y,585,1)
 t.save();t.translate(168,240);t.scale(.25,.25);t.lineWidth=9;t.lineCap='round';t.lineJoin='round'
 function stroke(x,points){
 t.beginPath()
 for(const [u,v] of points)t.lineTo(x+u,35+v)
 t.stroke()
 }
 function field(text,start){
 for(const [i,d] of [...text].entries()){
 const x=start+i*54
 if(d==='1')stroke(x,[[0,0],[6,38]])
 if(d==='7')stroke(x,[[0,0],[13,2],[26,13],[30,30],[30,38]])
 if(d==='0')stroke(x,[[15,0],[4,5],[0,18],[6,34],[18,38],[30,34],[35,15],[28,2],[15,0]])
 }
 }
 stroke(900,[[32,-6],[4,4],[0,23],[22,40],[52,40],[68,21],[60,0],[32,-6]])
 field('1771011',265);field('1000',1030);t.restore()
 const transfer=new DataTransfer()
 transfer.items.add(new File([await new Promise(r=>canvas.toBlob(r))],'hand.png',{type:'image/png'}))
 const input=document.querySelector('input[type=file]')
 input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}))
 })
 await page.waitForFunction(()=>document.querySelectorAll('[data-field="6"]').length===2&& !document.querySelector('input[type=file]').disabled,null,{timeout:80000})
 if(!await page.evaluate(()=>window.reviewPasses.join(',')==='1,2,3'))throw Error("Revisões ausentes")
 const hand=await readFields()
 console.log('Manuscrito simulado',hand[6],hand[0])
 if(hand[6]!=='1771011'||hand[0]!=='1.000'||await page.getByText('Conferir manuscrito').count()!==2)throw Error('Falha nas sugestões de manuscritos')
 await page.locator('[data-field="6"]').last().fill('1111111')
 await page.getByText('Reler foto e preencher campos vazios').last().click()
 await page.waitForSelector('input[type=file]:enabled',{timeout:80000})
 if((await readFields())[6]!=='1111111')throw Error('Correção manual substituída')
 console.log('Correção manual preservada')
 await page.getByText('+ Novo recebimento',{exact:true}).click()
 const last=page.locator('.quality fieldset').last()
 for(const [product,color] of [[0,'VERMELHO'],[1,'AMARELADA'],[2,'AMARELADA'],[3,'AMARELO'],[4,'INCOLOR']]){
 await last.locator('select').selectOption(String(product))
 const v=await readFields()
 if(v[11]!=='LII'||v[12]!==color)throw Error('Aspecto ou cor do modelo incorreto')
 }
 await last.locator('[data-field="12"]').fill('AMARELO')
 if(!await last.getByText('Conferir · modelo INCOLOR').isVisible())throw Error('Divergência visual sem aviso')
 console.log('Cinco padrões visuais e aviso de divergência verificados')
 // Six-page scan, upside down. Use synthetic pages only.
 const printed=await page.evaluate(async()=>{
 const {readQuality}=await import('/qualityRead.mjs')
 const c=document.createElement('canvas')
 c.width=1440;c.height=2020
 const ctx=c.getContext('2d')
 ctx.setTransform(-2,0,0,-2,1440,2020)
 ctx.fillStyle='white';ctx.fillRect(0,0,720,1010)
 ctx.fillStyle='black';ctx.font='bold 18px sans-serif'
 ctx.fillText('VIBRA BOLETIM DE CONFORMIDADE',70,65)
 ctx.font='13px sans-serif'
 ctx.fillText('GASOLINA COMUM C',245,175)
 ctx.fillText('Data de emissão: 14.12.2026',15,883)
 for(const y of [180,259,297,869])ctx.fillRect(10,y,685,1.5)
 const jpg=atob(c.toDataURL('image/jpeg',.94).split(',')[1])
 function fixture(brother){
 let s='%PDF-1.4\n',offsets=[0]
 const add=(i,str)=>{offsets.push(s.length);s+=i+' 0 obj\n'+str+'\nendobj\n'}
 add(1,'<< /Type /Catalog /Pages 2 0 R >>')
 add(2,'<< /Type /Pages /Kids [7 0 R 8 0 R 9 0 R 10 0 R 11 0 R 12 0 R] /Count 6 >>')
 add(3,brother?'<< /Producer (Brother Scanner System Image Conversion) >>':'<< /Producer (Test) >>')
 add(4,'<< /Type /XObject /Subtype /Image /Filter /DCTDecode /Width 1440 /Height 2020 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Length 5 0 R >>\nstream\n'+jpg+'\nendstream')
 add(5,String(jpg.length))
 const draw='q 720 0 0 1010 0 0 cm /Im0 Do Q'
 add(6,'<< /Length '+draw.length+' >>\nstream\n'+draw+'\nendstream')
 for(let i=7;i<=12;i++)add(i,'<< /Type /Page /Parent 2 0 R /Resources << /XObject << /Im0 4 0 R >> >> /MediaBox [0 0 720 1010] /Contents 6 0 R >>')
 const pos=s.length
 s+='xref\n0 13\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 13 /Root 1 0 R /Info 3 0 R >>\nstartxref\n'+pos+'\n%%EOF'
 return new File([Uint8Array.from(s,ch=>ch.charCodeAt(0))],'scan.pdf',{type:'application/pdf'})
 }
 const seen=new Set()
 const result=await readQuality(fixture(true),new AbortController().signal,()=>{},(_,i)=>seen.add(i))
 if(seen.size!==6)throw Error('Recortes de páginas ausentes')
 return result
 })
 if(printed.length!==6||printed.some(s=>extract(s)[0]?.p!==1))throw Error('Falha na leitura de PDF invertido')
 console.log('PDF de seis páginas invertidas reconhecido')
 const {printForm,defaults}=await import('../src/lib/quality.mjs')
 for(const count of [3,6]){
 const rows=Array.from({length:count},(_,i)=>({p:1,v:{0:'12.000',1:'16/12/2026',6:String(1000000+i),14:'735,7',15:'32,0'}}))
 await page.setContent(printForm({rows,config:defaults}))
 const pdf=await page.pdf({preferCSSPageSize:true})
 if((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length!==1)throw Error('Mais de uma página para '+count+' boletins')
 console.log(count+' boletins em uma folha A4')
 }
 await require('./check-cards.cjs')(page)
 await require('./login-layout.cjs')(page,babel)
 await require('./recovery-smoke.cjs')(page,babel)
 }catch(e){console.error('OCR failed',e.message);process.exitCode=1}
 finally{await browser?.close();server.close();fs.rmSync(base,{recursive:true,force:true})}
})
