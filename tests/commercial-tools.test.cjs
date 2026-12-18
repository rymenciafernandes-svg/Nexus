const assert=require('node:assert/strict'),test=require('node:test'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server')
const swc=require('next/dist/build/swc'),fs=require('fs')
const original=require.extensions['.js']
require.extensions['.js']=(m,p)=>{if(!p.includes('/commercial/tools/'))return original(m,p)
m._compile(swc.transformSync(fs.readFileSync(p,'utf8'),{filename:p,jsc:{parser:{syntax:'ecmascript',jsx:true},transform:{react:{runtime:'automatic'}},target:'es2020'},module:{type:'commonjs'}}).code,p)}
const tool=n=>require('../src/components/commercial/tools/'+n)
const products=[{id:'1',code:'100',name:'Item A',price:10,cost:8,stock:4},{id:'2',code:'101',name:'Item B',price:0,cost:8,stock:0}]
for(const n of ['AlertsView','BulkRepriceView','FlowStudio','PriceIntelligence','ReportsView','ProductCompareView','MarginSimulator','PlanningViews','FinancialPlanningViews']){
 test('Comercial '+n,()=>{
 const C=tool(n).default
 for(const view of n==='PlanningViews'?['fullprice','purchases','reportcompare','abc','matrix','goals','actions']:n==='FinancialPlanningViews'?['breakeven','scenarios']:['default'])
 for(const list of [[],products])assert(renderToStaticMarkup(React.createElement(C,{view,companyId:'test',ready:true,products:list,embedded:true,calculationMode:'margin'})).length>0)
 })}
test('Preço explícito e diagnóstico',()=>{
 const item=tool('commerce').calculateProduct(products[0])
 assert.equal(item.marginPct,20);assert.equal(item.markupPct,25);assert.equal(item.stockProfit,8)
 assert.equal(tool('financialPlanning').diagnose(products,'margin',30).below,1)
})
test('Simulação isolada e validação de conexões',()=>{
 const d=tool('studioGraph').template('margin'),run=tool('FlowStudio').evaluateFlow
 const result=run(d,products);assert.equal(result.rows.length,1);assert.equal(result.rows[0].price,10.5);assert.equal(products[0].price,10)
 d.graph.edges=[];assert.throws(()=>run(d,products))
})
test('Planos separados por empresa',()=>{
 const map=new Map();global.window={localStorage:{setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k)}}
 try{const p=tool('planning');p.writeLocal('one','tasks',[1]);assert.deepEqual(p.readLocal('two','tasks',[]),[]);assert.deepEqual(p.readLocal('one','tasks',[]),[1])}finally{delete global.window}
})

test('Brasil, regiões, comarcas e mediana por fonte',()=>{
 const {evaluate,regions,median}=tool('market')
 assert.equal(new Set(Object.values(regions).join(' ').split(' ')).size,27)
 const q={product_id:'1',source:'Mercado',city:'Dourados',district:'Dourados',uf:'MS',price:8,observed:'2026-12-15'}
 const rows=[q,{...q,price:6,observed:'2026-12-14'},{...q,source:'B',price:12},{...q,city:'São Paulo',district:'São Paulo',uf:'SP',price:20},{...q,observed:'2025-12-15',source:'Antigo'},{...q,observed:'2027-01-01',source:'Futuro'}]
 const run=filters=>evaluate(rows,products,{days:30,asOf:'2026-12-17',...filters})
 assert.equal(run({})[0].rows.length,3)
 assert.equal(run({region:'Centro-Oeste'})[0].ref,10)
 assert.equal(run({district:'sao paulo'})[0].gap,-50)
 assert.equal(run({city:'Dourados'})[0].gap,0)
 assert.equal(run({uf:'PR'}).length,0)
 assert.equal(median([]),null)
})

test('Mapa nacional com 27 UFs, mediana municipal e seleção sem preço',()=>{
 require.extensions['.jsx']=require.extensions['.js']
 const C=tool('BrazilMap').default
 const national=[15,17].map(price=>({city:'Dourados',uf:'MS',price}))
 const render=(uf,rows)=>renderToStaticMarkup(React.createElement(C,{filter:{uf},rows,national,product:products[0]}))
 const html=render('MS',national)
 assert.equal((html.match(/role="button"/g)||[]).length,27)
 assert(html.includes('16,00')&&html.includes('Dourados')&&html.includes('Mato Grosso do Sul'))
 assert(render('SP',[]).includes('Sem cotação neste recorte'))
 assert.deepEqual(tool('brazilStates').default.map(s=>s.id).sort(),Object.values(tool('market').regions).join(' ').split(' ').sort())
})

test('Radar: preço por UF, histórico e fontes sem cobertura',()=>{
 const {shade,priceHistory}=tool('market')
 const q={uf:'PA',product_id:'1',city:'Belém',district:'Belém',price:10,observed:'2026-12-16',source:'A'}
 const rows=[q,{...q,observed:'2026-12-17',price:12}]
 assert.equal(shade(rows,'PA',18),'#81dab5')
 assert.equal(shade(rows,'SP',18),'#bdc7cb')
 assert.equal(shade(rows,'PA',9),'#faa68e')
 assert.equal(shade(rows,'PA',11),'#f4d982')
 const history=priceHistory(rows,products[0],{uf:'PA',asOf:'2026-12-17',days:7})
 assert.deepEqual(history.map(x=>x.ref),[12,10])
})

test('Valida dígito de controle de GTIN antes da vinculação',()=>{
 const {validGTIN}=tool('gtin')
 for(const v of ['7894900027013','7894900011517','96385074','036000291452','10012345000017'])assert.equal(validGTIN(v),true,v)
 for(const v of ['7894900027014','10805','00000000','',undefined,'1E+13'])assert.equal(validGTIN(v),false)
})
