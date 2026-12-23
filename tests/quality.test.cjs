const test=require('node:test'),assert=require('node:assert/strict')
test('Duas NFs por produto, terceira em nova folha, sem trocar massas',async()=>{
 const {cell,sheets,defaults,printForm,extract}=await import('../src/lib/quality.mjs')
 const rows=['7.000','5.000','4.000','3.000'].map((n,i)=>({p:1,v:{0:n,1:i===3?'18/12/2026':'17/12/2026',6:String(123+i),14:i?'740,0':''}}))
 const pages=sheets(rows,2)
 assert.equal(pages.length,3)
 assert.equal(sheets(rows,1).length,4)
 const col=pages[0].cols[1]
 assert.equal(cell(col,1,0,defaults),'7.000 – 5.000')
 assert.equal(cell(col,1,6,defaults),'123 – 124')
 assert.equal(cell(col,1,14,defaults),'… – 740,0')
 assert.equal(printForm({rows,config:defaults,limit:2}).match(/<section>/g).length,3)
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
test('Leitor de manuscritos diferencia notas e volumes em faixas simuladas',()=>{
 const {recognize}=require('../public/quality-ink.js')
 const width=1628,height=112
 const data=new Uint8ClampedArray(width*height*4).fill(255)
 function stroke(x,points){
 for(let i=1;i<points.length;i++){
 const [a,b]=points[i-1],[c,d]=points[i]
 for(let t=0;t<=100;t++){
 const X=Math.round(x+a+(c-a)*t/100),Y=Math.round(35+b+(d-b)*t/100)
 for(let j=-4;j<=4;j++)for(let k=-4;k<=4;k++)data[((Y+j)*width+X+k)*4]=20
 }
 }
 }
 function field(text,start){
 for(const [i,d] of [...text].entries()){
 const x=start+i*54
 if(d==='1')stroke(x,[[0,0],[6,38]])
 if(d==='7')stroke(x,[[0,0],[13,2],[26,13],[30,30],[30,38]])
 if(d==='0')stroke(x,[[15,0],[4,5],[0,18],[6,34],[18,38],[30,34],[35,15],[28,2],[15,0]])
 }
 }
 const band={width,height,getContext:()=>({getImageData:()=>({data})})}
 assert.deepEqual(recognize(band),{nf:'',q:''})
 for(const [nf,q] of [['1771011','1000'],['1700177','7000']]){
 data.fill(255)
 stroke(900,[[32,-6],[4,4],[0,23],[22,40],[52,40],[68,21],[60,0],[32,-6]])
 field(nf,265)
 field(q,1030)
 assert.deepEqual(recognize(band),{nf,q})
 }
})
test('N e Q independentes, sem substituir números conflitantes nem misturar fotos',async()=>{
 const {withHandwriting}=await import('../src/lib/quality.mjs')
 const row={vibra:true,v:{0:'',6:''}}
 const a=withHandwriting(row,{nf:'987654',q:'6000'})
 assert.equal(a.v[0],'6.000')
 assert.equal(a.v[6],'987654')
 assert.deepEqual(a.suggested,[6,0])
 assert.equal(withHandwriting(row,{q:'8500'}).v[6],'')
 assert.equal(withHandwriting(row,{nf:'67301'}).v[0],'')
 assert.equal(withHandwriting(a,{nf:'987651'}).v[6],'')
 assert.equal(withHandwriting(row,{q:'0'}).v[0],'')
})
test('Vibra diesel com cor visual e dois limites lê apenas o resultado em 20/4°C',async()=>{
 const {extract}=await import('../src/lib/quality.mjs')
 for(const [type,p,cor,max,value] of [['B S10',3,'AMARELO','857,5','843,0'],['BS500',0,'VERMELHO','870,2','842,9']]){
 const [r]=extract(`Vibra Nome produto Óleo Diesel ${type}
 Característica Unidade Espec. Limite Inf. Sup. Resultado Método
 Aspecto visual - - Homog., límpido, isento de material part. NBR14954
 Condutividade elétrica 25 - 101 ASTM
 Cor visual - - ${cor} VISUAL
 Massa Específica a 20/4°C kg/m3 820,2 ${max} ${value} NBR7148
 Água por Karl Fischer ppm - 250,0 99,3 D6304
 OBS: Diesel B S10 Cor Amarelada Data de emissão: 14.12.2026`)
 assert.deepEqual([r.p,r.v[1],r.v[11],r.v[12],r.v[14]],[p,'14/12/2026','LII',cor,value])
 }
})
test('Vibra etanol mantém massa e teor distintos e ignora cor nas observações',async()=>{
 const {extract}=await import('../src/lib/quality.mjs')
 const [r]=extract('VIBRA ETANOL HIDRATADO COMBUSTÍVEL Aspecto Límpido e isento de impurezas - - Límpido e Isento de Impurezas VISUAL Cor - - Incolor Massa específica a 20 ºC kg/m³ 802,9 811,2 811,0 Teor Alcoólico Grau INPM 92,5 95,4 92,6 OBS: Cor Vermelho')
 assert.deepEqual([r.p,r.v[11],r.v[12],r.v[14],r.v[16]],[4,'LII','INCOLOR','811,0','92,6'])
})
test('Vibra não usa limites, água, rótulo de aspecto ou rodapé como resultado ausente',async()=>{
 const {extract}=await import('../src/lib/quality.mjs')
 for(const tail of ['820,2 857,5','820,2 857,5 -','- 857,5','820,2 -','']){
 const [r]=extract('VIBRA DIESEL BS10 Aspecto Límpido e Isento de Impurezas - - Cor visual - - VISUAL Massa Específica a 20/4°C kg/m3 '+tail+' NBR7148 Água por Karl Fischer ppm - 250,0 130,8 OBS: Cor Amarelo')
 assert.deepEqual([r.v[11],r.v[12],r.v[14]],['','',''])
 }
})
test('Resultados isolados por coluna não usam valores fixos por produto',async()=>{
 const {extract}=await import('../src/lib/quality.mjs')
 const [r]=extract('VIBRA\nDIESEL B S10\nResultado visual Homog. límpido, isento de material part.\nResultado visual 120\nResultado visual AMARELADO\nMassa específica resultado 835,7')
 assert.deepEqual([r.p,r.v[11],r.v[12],r.v[14]],[3,'LII','AMARELADO','835,7'])
})
test('Aspecto e cor por produto, inclusive ao trocar o combustível',async()=>{
 const {changeFuel,withVisualDefaults,fields}=await import('../src/lib/quality.mjs')
 const original={p:-1,v:fields.map(()=>'')}
 assert.equal(withVisualDefaults(original).v[11],'')
 original.v[0]='5.000';original.v[6]='123456'
 let row=original
 for(const [p,color] of ['VERMELHO','AMARELADA','AMARELADA','AMARELO','INCOLOR'].entries()){
 row=changeFuel(row,p)
 assert.deepEqual([row.v[11],row.v[12],row.v[0],row.v[6]],['LII',color,'5.000','123456'])
 assert.deepEqual(row.fromModel,[11,12])
 assert.deepEqual(row.v.slice(14),['','',''])
 }
})
test('Duas NFs preservam volumes e notas e exibem resultados iguais uma só vez no PDF',async()=>{
 const {cell,withVisualDefaults,defaults,fields,printForm}=await import('../src/lib/quality.mjs')
 const rows=['1234','1235'].map((nf,i)=>{
 const v=fields.map(()=>'')
 v[0]=i?'5.000':'7.000';v[1]='14/12/2026';v[6]=nf;v[14]='731,3';v[15]='32,0'
 if(!i){v[11]='LII';v[12]='AMARELADA'}
 return withVisualDefaults({p:1,v})
 })
 assert.deepEqual([0,6,11,12,14,15].map(k=>cell(rows,1,k,defaults)),['7.000 – 5.000','1234 – 1235','LII','AMARELADA','731,3','32,0'])
 const html=printForm({rows,config:defaults,limit:2})
 assert.match(html,/>LII<\/td>/)
 assert.match(html,/>AMARELADA<\/td>/)
 assert.doesNotMatch(html,/LII –|AMARELADA –/)
 assert.match(html,/>731,3<\/td>/)
 assert.match(html,/>32,0<\/td>/)
 assert.doesNotMatch(html,/731,3 –|32,0 –/)
})
test('Massa e teores mantêm diferenças e lacunas na ordem das notas',async()=>{
 const {cell,defaults}=await import('../src/lib/quality.mjs')
 for(const [p,k,a,b] of [[3,14,'843,0','844,1'],[1,15,'32,0','31,9'],[4,16,'92,6','92,7']]){
 const pair=(x,y)=>cell([x,y].map(value=>({p,v:{[k]:value}})),p,k,defaults)
 assert.equal(pair(a,a),a)
 assert.equal(pair(a,b),a+' – '+b)
 assert.equal(pair('',b),'… – '+b)
 assert.equal(pair(a,''),a+' – …')
 }
})
test('O modelo preserva e sinaliza resultados visuais diferentes',async()=>{
 const {visualDifferences,cell,withVisualDefaults,defaults,fields}=await import('../src/lib/quality.mjs')
 const a=withVisualDefaults({p:3,v:fields.map(()=>'')})
 const b=withVisualDefaults({p:3,v:fields.map((_,k)=>k===11?'TI':k===12?'VERMELHO':'')})
 assert.deepEqual(visualDifferences(a),[])
 assert.deepEqual(visualDifferences(b),[11,12])
 assert.equal(cell([a,b],3,11,defaults),'LII – TI')
 assert.equal(cell([a,b],3,12,defaults),'AMARELO – VERMELHO')
})
test('PDF mantém páginas separadas, inclusive quando ocorre falha depois da primeira',async()=>{
 const {readQuality}=await import('../src/lib/qualityRead.mjs')
 global.location={origin:'https://example.org'}
 global.document={createElement:()=>({remove(){}}),body:{append(frame){
 frame.contentWindow={postMessage(f,_,[port]){
 port.postMessage({count:3,index:0,progress:'Pág. 1',previews:{ink:{q:'2000'}}})
 port.postMessage({count:3,index:0,completed:'GASOLINA COMUM'})
 port.postMessage({count:3,index:1,progress:'Pág. 2',partial:'ETANOL',previews:{ink:{q:'5000'}}})
 port.postMessage({error:'Falha'});port.close()
 }}
 queueMicrotask(()=>frame.onload())
 }}}
 try{
 const clips=[]
 const pages=await readQuality({name:'teste.pdf'},new AbortController().signal,()=>{},(v,i)=>clips[i]=v.ink.q)
 assert.deepEqual([...pages],['GASOLINA COMUM','ETANOL',''])
 assert.deepEqual(clips,['2000','5000'])
 assert.match(pages.warning,/parcial/)
 }finally{delete global.document;delete global.location}
})
test('O scanner reconhece as quatro linhas em página inteira e rejeita a orientação invertida',()=>{
 const locate=require('../public/quality-layout.js')
 const gray=new Uint8Array(720*1010).fill(254)
 for(const y of [180,259,297,869])for(let x=20;x<700;x++)gray[y*720+x]=20
 assert.equal(locate(gray,1010,true).last,297)
 assert.equal(locate(gray.reverse(),1010,true),null)
})
test('A4 em branco ou parcialmente preenchido traz o modelo nas cinco colunas, inclusive nas folhas extras',async()=>{
 const {printForm,defaults,fields}=await import('../src/lib/quality.mjs')
 const config=[...defaults]
 config[5]='Distribuidora'
 const row={p:1,v:fields.map((_,i)=>i===6?'123456':i===14?'730,2':'')}
 for(const rows of [[],[{p:-1,v:[]}],[row],[row,row,row]]){
 const html=printForm({rows,config,limit:2})
 const pages=html.split('<section>').slice(1)
 assert.equal(pages.length,rows.length===3?2:1)
 for(const page of pages){
 const cells=label=>page.split('<td>'+label+'</td>')[1].split('</tr>')[0].match(/<td [^>]*>[^<]*<\/td>/g).map(s=>s.replace(/<[^>]*>/g,''))
 assert.deepEqual(cells('aspecto'),Array(5).fill('LII'))
 assert.deepEqual(cells('cor'),['VERMELHO','AMARELADA','AMARELADA','AMARELO','INCOLOR'])
 assert.deepEqual(cells('Distribuidor'),Array(5).fill('Distribuidora').map((v,i)=>i===1&&rows[0]?.p===1?'':v))
 for(const i of [0,1,6,14])assert.ok(cells(fields[i]).every((x,j)=>!x||j===1&&rows[0]?.p===1))
 }
 }
})
test('Caneta azul distingue dois pontos e separador de milhar de um dígito estreito',()=>{
 const {digitRun}=require('../public/quality-ink.js')
 const width=90,mask=new Uint8Array(width*80)
 for(const [x,y,h] of [[4,12,11],[4,37,10],[34,10,57],[60,50,13]]){
 for(let j=y;j<y+h;j++)mask.fill(24,j*width+x,j*width+x+14)
 }
 for(const threshold of [12,14,16,18,20]){
 assert.equal(digitRun(mask,width,4,17,threshold),false)
 assert.equal(digitRun(mask,width,34,47,threshold),true)
 assert.equal(digitRun(mask,width,60,73,threshold),false)
 }
})
test('A identificação por código recupera o produto ilegível e preserva a data na mesma folha',async()=>{
 const {extract,sheets}=await import('../src/lib/quality.mjs')
 const rows=['01.009.299','01011674','01.000.078','01.000.209'].map((code,i)=>extract('VIBRA\nCód.produto: Nome produto:\n'+code+' ????\nData de emissão: '+(i%2?'21,01.2027':'21.01.2027'))[0])
 assert.deepEqual(rows.map(r=>r.p),[0,3,1,4])
 assert.equal(rows[1].v[1],'21/01/2027')
 assert.equal(sheets(rows).length,1)
 assert.equal(extract('VIBRA Cód.produto: 01009299 GASOLINA COMUM')[0].p,-1)
 assert.equal(extract('VIBRA Cód.produto: 01009299\nCód.produto: 01011674')[0].p,-1)
 assert.equal(extract('VIBRA 01.009.299 Data de emissão: 31,02,2027')[0].p,-1)
 assert.equal(extract('VIBRA 01.009.299 Data de emissão: 31,02,2027')[0].v[1],'')
})

test('Agrupa até seis boletins por produto e data, com volumes alinhados às NFs',async()=>{
 const {sheets,printForm,defaults}=await import('../src/lib/quality.mjs')
 const rows=Array.from({length:6},(_,i)=>({p:1,v:{0:String(i+1)+'.000',1:'16/12/2026',6:String(1742055-i),14:'735,7'}}))
 const html=printForm({rows,config:defaults})
 assert.equal(html.match(/<section>/g).length,1)
 assert.ok(html.includes('1742055 – 1742054 – 1742053 –<br>1742052 – 1742051 – 1742050'))
 assert.ok(html.includes('1.000 – 2.000 – 3.000 –<br>4.000 – 5.000 – 6.000'))
 assert.equal(sheets([...rows,{...rows[0],p:3}]).length,1)
 assert.equal(sheets([...rows,rows[0]]).length,2)
 assert.equal(sheets([rows[0],{p:1,v:{1:'17/12/2026'}}]).length,2)
})
test('Revisões de N e Q exigem duas leituras iguais por campo',async()=>{
 const {reviewNumbers}=await import('../src/lib/quality.mjs')
 const row={v:['','16/12/2026','','','','','']}
 const a={nf:'1742055',q:'5000'},b={nf:'1742054',q:'5000'}
 assert.equal(reviewNumbers(row,[a,null,b]).v[6],'')
 assert.equal(reviewNumbers(row,[a,null,b]).v[0],'5.000')
 assert.equal(reviewNumbers(row,[a,b,b]).v[6],b.nf)
 assert.equal(reviewNumbers(row,[a,b,b,a]).v[6],'')
 assert.equal(reviewNumbers(row,[a,b,b,a]).v[0],'5.000')
 assert.equal(reviewNumbers(row,[a,b,b,b]).v[6],b.nf)
 assert.equal(reviewNumbers(row,[null,a,null,a]).v[6],a.nf)
 const other={...a,q:'7000'}
 assert.equal(reviewNumbers(row,[a,a,other,other]).v[0],'')
 assert.deepEqual(reviewNumbers(row,[a,null,null]).suggested,[])
 assert.deepEqual(reviewNumbers(row,[{},a,a]).suggested,[6,0])
 assert.equal(row.v[6],'')
})
