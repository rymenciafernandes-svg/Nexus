import {useEffect,useMemo,useState} from 'react';
const buyer={name:'COPASUL COMERCIO VAREJISTAS DE COMBUSTIVEIS',cnpj:'48.657.758/0001-23',ie:'284781150',address:'RUA PROL. 11 DE JUNHO, 1500 - CENTRO',city:'MARACAJU - MS',cep:'79150-000',phone:'(67) 3454-2070'};
const money=n=>Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const blank=()=>({description:'',unit:'UN',quantity:'1',price:''});
export default function NexusPurchaseOrder({companyId}){
 const [order,setOrder]=useState({number:'',date:new Date().toISOString().slice(0,10),delivery:'',payment:'',notes:''});
 const [supplier,setSupplier]=useState({name:'',document:'',ie:'',address:'',city:'',phone:'',email:''});
 const [items,setItems]=useState([blank()]);
 const [preview,setPreview]=useState(false);
 const [noPrices,setNoPrices]=useState(false);
 const [savedSuppliers,setSavedSuppliers]=useState([]);
 const [supplierSearch,setSupplierSearch]=useState('');
 const [supplierMessage,setSupplierMessage]=useState('');
 const supplierKey='nexus-oc-suppliers-'+(companyId||'default');
 useEffect(()=>{try{const data=JSON.parse(localStorage.getItem(supplierKey)||'[]');setSavedSuppliers(Array.isArray(data)?data:[])}catch{setSavedSuppliers([])}},[supplierKey]);
 const saveSupplier=()=>{
  if(!supplier.name.trim()){setSupplierMessage('Informe a razão social para salvar.');return}
  const key=(supplier.document||supplier.name).trim().toLocaleLowerCase('pt-BR');
  const next=[...savedSuppliers.filter(x=>(x.document||x.name).trim().toLocaleLowerCase('pt-BR')!==key),{...supplier}].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  try{localStorage.setItem(supplierKey,JSON.stringify(next));setSavedSuppliers(next);setSupplierMessage('Fornecedor salvo neste navegador.')}catch{setSupplierMessage('Não foi possível salvar neste navegador.')}
 };
 const deleteSupplier=(entry)=>{
  if(!window.confirm('Excluir este fornecedor salvo?'))return;
  const next=savedSuppliers.filter(x=>x!==entry);
  try{localStorage.setItem(supplierKey,JSON.stringify(next));setSavedSuppliers(next);setSupplierMessage('Fornecedor removido.')}catch{setSupplierMessage('Não foi possível remover.')}
 };
 const matches=savedSuppliers.filter(x=>[x.name,x.document,x.city].some(v=>String(v||'').toLocaleLowerCase('pt-BR').includes(supplierSearch.toLocaleLowerCase('pt-BR')))).slice(0,12);
 const total=useMemo(()=>items.reduce((sum,i)=>sum+(Number(i.quantity)||0)*(Number(i.price)||0),0),[items]);
 const change=(setter,key,value)=>setter(old=>({...old,[key]:value}));
 const itemChange=(index,key,value)=>setItems(old=>old.map((i,j)=>j===index?{...i,[key]:value}:i));
 const valid=order.number.trim()&&supplier.name.trim()&&items.some(i=>i.description.trim()&&Number(i.quantity)>0&&(noPrices||(Number(i.price)>=0&&i.price!=='')));
 const dateLabel=order.date?order.date.split('-').reverse().join('/'):'';
 return <div className="space-y-5">
 <style jsx global>{`
 .oc-paper{background:#fff;color:#000;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.3;width:100%;max-width:794px;margin:auto;padding:15mm 12mm;min-height:275mm;box-sizing:border-box}
 .oc-paper *{box-sizing:border-box}.oc-paper .oc-brand{display:flex;justify-content:flex-start;align-items:center;margin-bottom:5px}.oc-paper .oc-brand img{width:130px;height:85px;object-fit:contain;object-position:left center;display:block;filter:grayscale(1);}.oc-paper table{width:100%;border-collapse:collapse;table-layout:fixed}.oc-paper th,.oc-paper td{border:1px solid #111;padding:5px 6px;vertical-align:top;overflow-wrap:anywhere}.oc-paper th{font-weight:700;background:#fff;text-align:left}.oc-paper .oc-heading{border:1px solid #111;text-align:center;padding:7px;font-weight:700;font-size:16px}.oc-paper .oc-band{background:#fff;border:1px solid #111;border-bottom:0;text-align:center;font-weight:700;padding:5px}.oc-paper .oc-sign{height:95px;display:flex;justify-content:space-around;align-items:flex-end;gap:25px;padding-bottom:8px}.oc-paper .oc-sign>div{min-width:40%;text-align:center;border-top:1px solid #111;padding-top:5px}
 @media print{ @page{size:A4 portrait;margin:0} html,body,#__next{background:white!important;color:black!important;margin:0!important;padding:0!important;overflow:visible!important;height:auto!important} body *{visibility:hidden!important} .oc-paper,.oc-paper *{visibility:visible!important}.oc-paper{position:absolute!important;top:0!important;left:0!important;max-width:none!important;width:210mm!important;min-height:297mm!important;padding:12mm!important;margin:0!important;box-shadow:none!important;border:none!important}.oc-paper tr{break-inside:avoid}.oc-paper .oc-sign{break-inside:avoid} }
 `}</style>
 <div className="panel space-y-2"><h2 className="text-xl font-bold">Gerador de Ordem de Compra — COPASUL</h2><p className="small">Preencha os dados do fornecedor e os itens. O documento para impressão será preto e branco, em A4, com quadros e espaço para assinaturas. Não é um documento fiscal eletrônico.</p></div>
 <div className="grid gap-4 lg:grid-cols-2">
 <section className="panel space-y-3"><h3 className="font-semibold">Dados da ordem</h3>
 <label className="block text-sm">Número da ordem<input className="field mt-1 w-full" value={order.number} onChange={e=>change(setOrder,'number',e.target.value)} placeholder="Ex.: OC-0001"/></label>
 <label className="block text-sm">Data de emissão<input type="date" className="field mt-1 w-full" value={order.date} onChange={e=>change(setOrder,'date',e.target.value)}/></label>
 <label className="block text-sm">Prazo de entrega<input className="field mt-1 w-full" value={order.delivery} onChange={e=>change(setOrder,'delivery',e.target.value)}/></label>
 <label className="block text-sm">Condição de pagamento<input className="field mt-1 w-full" value={order.payment} onChange={e=>change(setOrder,'payment',e.target.value)}/></label>
 <label className="flex items-center gap-3 rounded-lg border border-[#294236] p-3 text-sm"><input type="checkbox" checked={noPrices} onChange={e=>setNoPrices(e.target.checked)} /> <span><strong>Produtos sem valores na OC</strong><span className="block text-xs opacity-75">Oculta preços unitários e totais no PDF. Não é necessário informar os valores dos itens.</span></span></label>
 <label className="block text-sm">Observações<textarea className="field mt-1 w-full" rows={3} value={order.notes} onChange={e=>change(setOrder,'notes',e.target.value)}/></label>
 </section>
 <section className="panel space-y-3"><h3 className="font-semibold">Fornecedor</h3>
 <div className="rounded-lg border border-[#294236] p-3 space-y-2">
 <label className="block text-sm">Pesquisar fornecedor salvo<input className="field mt-1 w-full" value={supplierSearch} onChange={e=>setSupplierSearch(e.target.value)} placeholder="Nome, CNPJ/CPF ou cidade"/></label>
 {matches.length>0?<div className="max-h-44 overflow-y-auto space-y-1">{matches.map((entry,i)=><div key={i} className="flex items-center gap-2"><button type="button" className="secondary flex-1 text-left" onClick={()=>{setSupplier({...entry});setSupplierMessage('Dados do fornecedor preenchidos.')}}>{entry.name}{entry.document?' · '+entry.document:''}</button><button type="button" className="secondary" onClick={()=>deleteSupplier(entry)} aria-label={'Excluir '+entry.name}>Excluir</button></div>)}</div>:<p className="text-xs opacity-70">Nenhum fornecedor salvo encontrado.</p>}
 <button type="button" className="secondary" onClick={saveSupplier}>Salvar / atualizar fornecedor</button>
 {supplierMessage&&<p className="text-xs" role="status">{supplierMessage}</p>}
 <p className="text-xs opacity-70">Os fornecedores ficam salvos somente neste navegador, por empresa. Não são sincronizados entre dispositivos.</p>
 </div>
 {[[ 'name','Razão social'],['document','CNPJ / CPF'],['ie','Inscrição estadual'],['address','Endereço'],['city','Cidade / UF'],['phone','Telefone'],['email','E-mail']].map(([key,label])=><label key={key} className="block text-sm">{label}<input className="field mt-1 w-full" value={supplier[key]} onChange={e=>change(setSupplier,key,e.target.value)}/></label>)}
 </section></div>
 <section className="panel space-y-3"><h3 className="font-semibold">Itens da compra</h3>{items.map((item,index)=><div key={index} className="grid grid-cols-2 md:grid-cols-[2fr_.7fr_.7fr_1fr_auto] gap-2 items-end border-b border-[#294236] pb-3">
 <label className="text-sm col-span-2 md:col-span-1">Descrição<input className="field mt-1 w-full" value={item.description} onChange={e=>itemChange(index,'description',e.target.value)}/></label>
 <label className="text-sm">Unidade<input className="field mt-1 w-full" value={item.unit} onChange={e=>itemChange(index,'unit',e.target.value)}/></label>
 <label className="text-sm">Quantidade<input type="number" min="0.001" step="any" className="field mt-1 w-full" value={item.quantity} onChange={e=>itemChange(index,'quantity',e.target.value)}/></label>
 {!noPrices&&<label className="text-sm">Valor unitário (R$)<input type="number" min="0" step="0.01" className="field mt-1 w-full" value={item.price} onChange={e=>itemChange(index,'price',e.target.value)}/></label>}
 <button type="button" className="secondary" disabled={items.length===1} onClick={()=>setItems(old=>old.filter((_,j)=>j!==index))}>Remover</button></div>)}
 <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" className="secondary" onClick={()=>setItems(old=>[...old,blank()])}>+ Adicionar item</button>{!noPrices&&<strong>Total: {money(total)}</strong>}</div>
 </section>
 <div className="flex flex-wrap gap-3"><button type="button" className="primary" disabled={!valid} onClick={()=>setPreview(true)}>Visualizar documento</button>{preview&&<button type="button" className="secondary" onClick={()=>window.print()}>Imprimir / Salvar como PDF</button>}{preview&&<button type="button" className="secondary" onClick={()=>setPreview(false)}>Ocultar prévia</button>}</div>
 {!valid&&<p className="small">Para visualizar, informe o número da ordem, a razão social do fornecedor e pelo menos um item com quantidade{noPrices?'':' e preço'}.</p>}
 {preview&&<div className="overflow-x-auto rounded-lg bg-white py-3"><article className="oc-paper" aria-label="Prévia da Ordem de Compra">
 <table><tbody><tr><td style={{width:'65%'}}><div className="oc-brand"><img src="data:image/jpeg;base64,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" alt="Logomarca Posto Carreteiro Copasul" /></div><strong>{buyer.name}</strong><div>{buyer.address}</div><div>{buyer.city} · CEP {buyer.cep}</div><div>CNPJ: {buyer.cnpj} · IE: {buyer.ie}</div><div>Telefone: {buyer.phone}</div></td><td style={{textAlign:'center',verticalAlign:'middle'}}><strong>ORDEM DE COMPRA</strong><div>Nº {order.number}</div><div>Emissão: {dateLabel}</div></td></tr></tbody></table>
 <div className="oc-heading">ORDEM DE COMPRA — COPASUL</div>
 <div className="oc-band">DADOS DO COMPRADOR</div><table><tbody><tr><td><strong>Razão social:</strong> {buyer.name}</td><td><strong>CNPJ:</strong> {buyer.cnpj}</td></tr><tr><td><strong>Endereço:</strong> {buyer.address} — {buyer.city}</td><td><strong>IE:</strong> {buyer.ie}</td></tr></tbody></table>
 <div className="oc-band">DADOS DO FORNECEDOR</div><table><tbody><tr><td><strong>Razão social:</strong> {supplier.name}</td><td><strong>CNPJ/CPF:</strong> {supplier.document||'—'}</td></tr><tr><td><strong>Endereço:</strong> {supplier.address||'—'} — {supplier.city||'—'}</td><td><strong>IE:</strong> {supplier.ie||'—'}</td></tr><tr><td><strong>Telefone:</strong> {supplier.phone||'—'}</td><td><strong>E-mail:</strong> {supplier.email||'—'}</td></tr></tbody></table>
 <div className="oc-band">PRODUTOS / SERVIÇOS</div><table><thead><tr><th style={{width:'7%'}}>ITEM</th><th>DESCRIÇÃO</th><th style={{width:'10%'}}>UN.</th><th style={{width:'12%'}}>QTD.</th>{!noPrices&&<><th style={{width:'17%'}}>V. UNIT.</th><th style={{width:'18%'}}>V. TOTAL</th></>}</tr></thead><tbody>{items.filter(i=>i.description.trim()).map((i,j)=><tr key={j}><td>{j+1}</td><td>{i.description}</td><td>{i.unit}</td><td>{i.quantity}</td>{!noPrices&&<><td>{money(i.price)}</td><td>{money((Number(i.quantity)||0)*(Number(i.price)||0))}</td></>}</tr>)}{!noPrices&&<tr><td colSpan={5} style={{textAlign:'right'}}><strong>VALOR TOTAL</strong></td><td><strong>{money(total)}</strong></td></tr>}</tbody></table>
 {noPrices&&<p style={{border:'1px solid #111',padding:6,margin:0,fontWeight:'bold'}}>ORDEM DE COMPRA SEM VALORES — PREÇOS NÃO INFORMADOS</p>}
 <div className="oc-band">CONDIÇÕES COMERCIAIS</div><table><tbody><tr><td><strong>Prazo de entrega:</strong> {order.delivery||'—'}</td><td><strong>Pagamento:</strong> {order.payment||'—'}</td></tr><tr><td colSpan={2} style={{minHeight:60}}><strong>Observações:</strong><div style={{whiteSpace:'pre-wrap',minHeight:42}}>{order.notes||'—'}</div></td></tr></tbody></table>
 <div className="oc-band">ASSINATURAS</div><div style={{border:'1px solid #111',borderTop:0}} className="oc-sign"><div>Responsável pela compra — COPASUL</div><div>Fornecedor / Recebimento</div></div>
 <p style={{textAlign:'center',fontSize:9,marginTop:12}}>Documento comercial gerado pelo NEXUS · Não substitui documento fiscal.</p>
 </article></div>}
 </div>;
}
