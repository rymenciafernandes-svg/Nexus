const test=require('node:test'),assert=require('node:assert/strict')
test('Sinaliza bonificação e exige conferência integral',async()=>{
 const {bonus,units,match}=await import('../src/lib/xmlBonus.mjs')
 const p={cfop:'5910',q:2,cost:10,name:'Produto',unit:'CX',ean:'7890000000001'}
 assert.ok(bonus(p,{}))
 assert.ok(bonus({...p,cfop:'6910'},{}))
 assert.equal(bonus({...p,cfop:'5102'},{}),'')
 assert.equal(units(p),null)
 assert.equal(units({...p,received:'2',factor:'6'}),12)
 assert.equal(units({...p,received:'1',factor:'6'}),null)
 assert.ok(match(p,{barcode:p.ean}))
 assert.equal(match(p,{barcode:'7890000000002',product:p.name}),'')
 assert.equal(match({...p,ean:'SEM GTIN'},{barcode:'SEM GTIN'}),'')
})