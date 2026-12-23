const test=require('node:test'),assert=require('node:assert/strict')
test('Identificação explícita e última venda',async()=>{
 const {identify,parse}=await import('../src/lib/brandFuels.mjs')
 for(const s of ['GASOLINA PREMIUM','GASOLINA ADITIVADA','DIESEL GRID','ETANOL V-POWER'])assert.equal(identify(s),undefined)
 assert.equal(identify('Gasolina V Power Racing'),'Shell V-Power Racing')
 assert.equal(identify('Gasolina Octapro'),'Ipiranga Octapro')
 assert.equal(identify('Gasolina Podium'),'Petrobras Podium')
 const card='<h6>GASOLINA GRID Bico 12</h6><span>R$ 6,540</span><span>LITRO</span><span class="valor_ultima_venda">R$ 6,538</span><div class="cartao_contribuinte_bloco_esquerdo">Posto<br>Rua<br>Maceio, AL</div>'
 const rows=parse(card+card+card.replace('GRID','ADITIVADA'))
 assert.equal(rows.length,1)
 assert.equal(rows[0].price,6.538)
})
