const test=require('node:test'),assert=require('node:assert/strict')
test('Duas NFs por produto, terceira em nova folha, sem trocar massas',async()=>{
 const {cell,sheets,defaults,printForm,extract}=await import('../src/lib/quality.mjs')
 const rows=['7.000','5.000','4.000','3.000'].map((n,i)=>({p:1,v:{0:n,1:i===3?'18/12/2026':'17/12/2026',6:String(123+i),14:i?'740,0':''}}))
 const pages=sheets(rows)
 assert.equal(pages.length,3)
 assert.equal(sheets(rows,1).length,4)
 const col=pages[0].cols[1]
 assert.equal(cell(col,1,0,defaults),'7.000 – 5.000')
 assert.equal(cell(col,1,6,defaults),'123 – 124')
 assert.equal(cell(col,1,14,defaults),'… – 740,0')
 assert.equal(printForm({rows,config:defaults}).match(/<section>/g).length,3)
 assert.equal(extract('NF 123 Gasolina comum Volume: 7.000 Massa específica a 20°C: 740,2')[0].v[14],'740,2')
 assert.deepEqual(extract('DIESEL BS500 GASOLINA COMUM GASOLINA PREMIUM DIESEL BS10 ETANOL').map(x=>x.p),[0,1,2,3,4])
})
test('Aspecto e cor acompanham cada combustível e permanecem vazios se ausentes',async()=>{
 const {extract,printForm,defaults}=await import('../src/lib/quality.mjs')
 const rows=extract('Gasolina comum Aspecto: LII Cor: Amarelada Diesel BS500 Cor: Vermelho Aspecto: LI Etanol')
 assert.deepEqual(rows.map(r=>[r.v[11],r.v[12]]),[['LII','AMARELADA'],['LI','VERMELHO'],['','']])
 assert.match(printForm({rows,config:defaults}),/AMARELADA/)
})
test('Vibra: cabeçalho manuscrito, resultado e emissão em vez da observação',async()=>{
 const {extract,sheets}=await import('../src/lib/quality.mjs')
 const [item]=extract('Vibra Boletim de conformidade Número do tanque n: 1741547 Q: 12.000 Nome produto Gasolina comum C Aspecto Límpido e isento de impurezas - - Homogêneo, límpido e isento de impurezas Cor - - Amarelada Massa específica a 20°C kg/m3 715,0 - 731,3 ASTM Álcool Etílico Anidro %(V) 31,0 33,0 32,0 OBS 12.12.2026 Nº 94228.2026 Data de emissão: 14.12.2026')
 assert.equal(item.p,1)
 assert.deepEqual(item.v,{0:'12.000',1:'14/12/2026',6:'1741547',11:'LII',12:'AMARELADA',14:'731,3',15:'32,0'})
 const [b]=extract('VIBRA Gasolina comum Massa específica a 20°C kg/m3 715,0 - ASTM OBS 12.12.2026 Nº 94228.2026')
 for(const k of [0,1,6,14])assert.equal(b.v[k],'')
 assert.equal(sheets(extract('Vibra N: 54321 Q: 5000')).length,0)
})
test('Leitor libera a tela ao cancelar, falhar ou concluir',async()=>{
 const {readQuality}=await import('../src/lib/qualityRead.mjs')
 let removed=0
 global.location={origin:'https://example.org'}
 global.document={createElement:()=>({remove(){removed++}}),body:{append(frame){
 frame.contentWindow={postMessage(f,_,[port]){
 port.postMessage({progress:'Lendo'})
 port.postMessage(f.value);port.close()
 }}
 queueMicrotask(()=>frame.onload())
 }}}
 try{
 const c=new AbortController(),run=value=>readQuality({name:'test.jpg',value},c.signal,()=>{})
 assert.deepEqual(await run(['VIBRA']),['VIBRA'])
 await assert.rejects(run({error:'falhou'}),/falhou/)
 const pending=run(null);c.abort()
 await assert.rejects(pending,/interrompida/)
 assert.equal(removed,3)
 }finally{delete global.document;delete global.location}
})
test('Leitura mantém os campos parciais quando falha a etapa seguinte',async()=>{
 const {readQuality}=await import('../src/lib/qualityRead.mjs')
 global.location={origin:'https://example.org'}
 global.document={createElement:()=>({remove(){}}),body:{append(frame){
 frame.contentWindow={postMessage(f,_,[port]){
 port.postMessage({progress:'Lendo',partial:'VIBRA GASOLINA COMUM'})
 port.postMessage({error:'Falhou'});port.close()
 }}
 queueMicrotask(()=>frame.onload())
 }}}
 try{
 const pages=await readQuality({name:'foto.jpg'},new AbortController().signal,()=>{})
 assert.equal(pages[0],'VIBRA GASOLINA COMUM')
 assert.match(pages.warning,/parcial/)
 }finally{delete global.document;delete global.location}
})
test('Vibra não importa a referência das observações como NF sem cabeçalho',async()=>{
 const {extract}=await import('../src/lib/quality.mjs')
 for(const text of ['VIBRA OBS TQ104/107 Nº 94228.2026 QUA02323','Vibra N: 94228.2026 Q: 1000','VIBRA Nº 94228 2026']){
 const [r]=extract(text)
 assert.equal(r.v[6],'');assert.equal(r.v[0],'')
 }
 const [item]=extract('VIBRA GASOLINA COMUMC Cor - - Amarclada Data de emissio: 14.12 2026')
 assert.equal(item.p,1);assert.equal(item.v[12],'AMARELADA');assert.equal(item.v[1],'14/12/2026')
})
test('Massa logo abaixo de PFE utiliza resultado variável, com vírgula perdida só após 715,0',async()=>{
 const {extract}=await import('../src/lib/quality.mjs')
 const read=s=>extract('VIBRA Gasolina comum C\nDestilação PFE 215 179\n'+s)[0].v[14]
 assert.equal(read('Massa Específica a 20°C kg/m3 715,0 - 7313'),'731,3')
 assert.equal(read('7150 — 746,8 ASTM'),'746,8')
 assert.equal(read('715,0 -'),'')
 assert.equal(read('715,0 - 12.000'),'')
 assert.equal(read('713,0 - 7313'),'')
})
test('Detecta a posição da tabela pelo alinhamento das linhas inclinadas',()=>{
 const locate=require('../public/quality-layout.js')
 const gray=new Uint8Array(720*1280).fill(235)
 assert.equal(locate(gray,1280),null)
 for(const y of [289,343,369,841])for(let x=90;x<630;x++)gray[(y+Math.round((x-360)*-.04))*720+x]=65
 const grid=locate(gray,1280)
 assert.equal(grid.last,369)
 assert.equal(grid.footer,841)
})
test('Leitura por faixas mantém campos impressos quando N e Q não são legíveis',async()=>{
 const {extract}=await import('../src/lib/quality.mjs')
 const [r]=extract('Vibra\nGASOL INA COMUM C\nData de emissio; 14.12.2026\nDestilação: PFE 215 179\n715.0 - 7313\nHomogétneo, limpido ¢ isento de impurezas\nCor - - Amarclada')
 assert.equal(r.p,1)
 assert.deepEqual([0,1,6,11,12,14].map(k=>r.v[k]),['','14/12/2026','','LII','AMARELADA','731,3'])
})
test('Linhas da coluna Resultado lidas com o motor de português',async()=>{
 const {extract}=await import('../src/lib/quality.mjs')
 for(const color of ['Amaretada','Amarciada','Amarelada']){
 const [item]=extract('VIBRA\nGASOLINA COMUM C\nData de emissão: 14.12 2026\nAspecto Homogênco, límpido e isento de impurezas VISUAL\nCor - '+color+' VISUAL\nMassa específica a 20°C 715,0 - 738,4')
 assert.deepEqual([1,11,12,14].map(k=>item.v[k]),['14/12/2026','LII','AMARELADA','738,4'])
 }
})
test('Vibra aceita o separador de OCR em límpido e isento, sem assumir análise ausente',async()=>{
 const {extract}=await import('../src/lib/quality.mjs')
 const aspect=s=>extract('VIBRA GASOLINA COMUM '+s)[0].v[11]
 assert.equal(aspect('Homogênco, limpido « isento de impurezas'),'LII')
 assert.equal(aspect('Homogêneo, límpido com impurezas'),'')
 assert.equal(aspect(''),'')
})
