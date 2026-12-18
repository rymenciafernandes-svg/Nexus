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
 }catch(e){console.error('OCR failed',e.message);process.exitCode=1}
 finally{await browser?.close();server.close();fs.rmSync(base,{recursive:true,force:true})}
})
