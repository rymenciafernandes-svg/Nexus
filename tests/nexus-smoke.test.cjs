const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const home=read('src/pages/index.js');
const clients=read('src/components/stock/NexusStockClients.jsx');
const notifications=read('src/components/NexusNotifications.jsx');
const overview=read('src/components/stock/NexusStockOverview.jsx');
const poster=read('src/components/stock/NexusPoster.jsx');
const settings=read('src/components/NexusSettings.jsx');
test('Rotas de estoque e sistema presentes no menu',()=>{
 for(const route of ['stock-overview','stock','uniforms','expiry','stockreports','poster','stock-clients','stock-due','notifications','settings'])assert.match(home,new RegExp("'"+route+"'"),route);
});
test('Cada tela nova tem componente e roteamento',()=>{
 for(const component of ['NexusStockOverview','NexusPoster','NexusStockClients','NexusNotifications','NexusSettings'])assert.match(home,new RegExp('<'+component+'\\b'));
});
test('Módulos novos consultam empresa selecionada',()=>{
 for(const [name,source] of [['clients',clients],['notifications',notifications],['overview',overview],['poster',poster]])assert.match(source,/\.eq\('company_id',companyId\)/,name);
});
test('Clientes e vencimentos gravam company_id',()=>{
 assert.match(clients,/company_id:companyId,name:/);
 assert.match(clients,/company_id:companyId,client_id:/);
 assert.match(clients,/\.eq\('id',item\.id\)\.eq\('company_id',companyId\)/);
});
test('Notificações não fazem envio externo',()=>{
 assert.doesNotMatch(notifications,/fetch\(|sendEmail\(|sendMail\(/);
});
test('Cartaz não atualiza preços no banco',()=>{
 assert.doesNotMatch(poster,/\.update\(|\.insert\(|\.upsert\(|\.rpc\(/);
 assert.match(poster,/frame\.contentWindow\.print\(\)/);
});
test('Preferências de aparência são locais',()=>{
 assert.match(settings,/saveAppearance/);
 assert.match(read('src/lib/appearance.js'),/localStorage\.setItem/);
 assert.doesNotMatch(settings,/supabase\.from\(|supabase\.rpc\(/);
});
test('Menu mantém Comercial independente do Estoque',()=>{
 assert.match(home,/label:'ESTOQUE'/);
 assert.match(home,/label:'COMERCIAL'/);
 assert.match(home,/NexusCommercial/);
});

test('Envio de OC exige autenticação e confirmação explícita',()=>{
 const api=read('src/pages/api/oc-send.js');
 assert.match(api,/req\.method!=='POST'/);
 assert.match(api,/Bearer/);
 assert.match(api,/confirmar!==true/);
 assert.match(api,/nexus_oc_claim_send/);
 assert.match(api,/Idempotency-Key/);
 assert.match(api,/SUPABASE_SERVICE_ROLE_KEY/);
});
test('PDF de OC tem limite de tamanho e assinatura validada',()=>{
 const api=read('src/pages/api/oc-send.js');
 assert.match(api,/5\*1024\*1024/);
 assert.match(api,/%PDF-/);
});
test('Envio de OC fica pendente nas configurações e o gerador continua disponível',()=>{
 assert.match(home,/label:'FATURAMENTO'/);
 assert.doesNotMatch(home,/oc-dispatch|NexusOCDispatch/);
 assert.match(home,/active==='settings'.*Envio de Ordens de Compra.*Pendente/);
 assert.match(home,/purchase-order/);
 assert.match(read('src/pages/api/oc-send.js'),/const envioAtivo=false/);
});
test('Barras invisíveis preservam rolagem independente',()=>{
 assert.match(home,/nexus-scroll-area/);
 assert.match(home,/scrollbar-width: none/);
 assert.match(home,/md:overflow-y-auto/);
});

test('Contagem e publicação XPERT têm entradas distintas e retomada pelo painel',()=>{
 const stock=read('src/components/stock/NexusStockImport.jsx');
 assert.match(home,/\['stock','Contagem de Estoque'/);
 assert.match(home,/\['stock-import','Importar Relatórios XPERT'/);
 assert.match(home,/setResumeRequest\(n=>n\+1\);navigate\('stock'\)/);
 assert.match(stock,/eq\('company_id',companyId\)\.eq\('status','draft'\)\.order\('updated_at',\{ascending:false\}\)/);
 assert.match(stock,/eq\('company_id',companyId\)\.eq\('report_group_id',group.id\)/);
});
