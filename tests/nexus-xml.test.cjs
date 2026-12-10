const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const source=fs.readFileSync(require.resolve('../src/components/billing/NexusXml.jsx'),'utf8');

test('Conferência XML apresenta dados fiscais e da nota para revisão',()=>{
 for(const field of ['serie','NCM','CFOP','vProd','vDesc','vFrete','vTotTrib','Chave de acesso','Destinatário'])assert.ok(source.includes(field),field);
});

test('Conferência mantém busca manual e sugestões de correspondência únicas',()=>{
 assert.match(source,/type="search"/);
 assert.match(source,/codeMatches\.length===1\?codeMatches:nameMatches\.length===1\?nameMatches/);
 assert.match(source,/Vínculo sugerido automaticamente/);
});

test('Conversão para litros ocorre apenas para unidades explicitamente volumétricas',()=>{
 assert.match(source,/\['l','lt','lts','litro','litros'\]/);
 assert.match(source,/\['ml','mililitro','mililitros'\]/);
 assert.match(source,/volumeUnit\(val\(p,'uTrib'\)\)/);
 assert.match(source,/Custo bruto aproximado: \$\{money\(unitCostPerLiter\)\}\/L/);
});

test('Analista estima unidades por pacote só quando XML ou descrição dão essa informação',async()=>{
 const {inferPackCount}=await import('../src/lib/xmlPackaging.mjs');
 assert.deepEqual(inferPackCount({description:'BAURU (20 UNIDADES)'}),{count:20,source:'descrição do produto no XML'});
 assert.deepEqual(inferPackCount({description:'COPO 12x180ml'}),{count:12,source:'descrição do produto no XML'});
 assert.deepEqual(inferPackCount({commercialUnit:'PCT',quantity:2,tributaryUnit:'UN',tributaryQuantity:24}),{count:12,source:'conversão de unidades informada no XML'});
 assert.equal(inferPackCount({description:'SACO 500G',commercialUnit:'PCT',quantity:1}),null);
});

test('Conferência exibe fator encontrado e calcula o total de unidades',()=>{
 assert.match(source,/inferPackCount\(/);
 assert.match(source,/Analista identificou/);
 assert.match(source,/estimatedUnits=\s*factor>0\?received\*factor:null/);
 assert.match(source,/Unidades que vêm em cada pacote/);
});

test('Prévia XML não grava nem altera dados comerciais ou estoque',()=>{
 assert.match(source,/eq\('company_id',companyId\)/);
 assert.doesNotMatch(source,/\.update\(|\.insert\(|\.upsert\(|\.rpc\(/);
});
