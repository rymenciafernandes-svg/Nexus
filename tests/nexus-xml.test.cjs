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

test('Prévia XML não grava nem altera dados comerciais ou estoque',()=>{
 assert.match(source,/eq\('company_id',companyId\)/);
 assert.doesNotMatch(source,/\.update\(|\.insert\(|\.upsert\(|\.rpc\(/);
});
