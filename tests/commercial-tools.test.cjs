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
