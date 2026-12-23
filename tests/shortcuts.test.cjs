const test=require('node:test'),assert=require('node:assert/strict')
test('Atalhos do HYDRA respeitam campos de edição e modificadores',async()=>{
 const {shortcut}=await import('../src/lib/shortcuts.mjs')
 const key={ctrlKey:true,key:'t'}
 assert.deepEqual([...'drUPt'].map(k=>shortcut({...key,key:k})),['fuel-quality','purchase-order','schedules','schedules-convenience','commercial-market'])
 assert.equal(shortcut({...key,altKey:true}),'commercial-market')
 for(const change of [{shiftKey:true},{ctrlKey:false},{target:{closest:()=>true}},{key:'k'}])assert.equal(shortcut({...key,...change}),undefined)
})
