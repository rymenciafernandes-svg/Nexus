const test=require('node:test'),assert=require('node:assert/strict')
test('Distingue UFs, acentos e cidades sem preço local',async()=>{
 const {cityKey,nearby}=await import('../src/lib/nearby.mjs')
 const origin={lat:-21,lon:-55}
 const points=new Map([[cityKey('MS','Município'),origin],[cityKey('GO','Municipio'),{lat:-14,lon:-55}],[cityKey('MS','Próximo'),{lat:-22,lon:-55}]])
 const rows=nearby(points,origin,[{uf:'MS',city:'Municipio'},{uf:'GO',city:'Municipio'},{uf:'MS',city:'PROXIMO'}])
 assert.equal(rows.length,1)
 assert.equal(Math.round(rows[0].km),111)
})
