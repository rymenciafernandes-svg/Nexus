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
 .oc-paper *{box-sizing:border-box}.oc-paper .oc-brand{display:flex;justify-content:flex-start;align-items:center;margin-bottom:5px}.oc-paper .oc-brand img{width:130px;height:95px;object-fit:contain;object-position:left center;display:block;filter:grayscale(1);}.oc-paper table{width:100%;border-collapse:collapse;table-layout:fixed}.oc-paper th,.oc-paper td{border:1px solid #111;padding:5px 6px;vertical-align:top;overflow-wrap:anywhere}.oc-paper th{font-weight:700;background:#fff;text-align:left}.oc-paper .oc-heading{border:1px solid #111;text-align:center;padding:7px;font-weight:700;font-size:16px}.oc-paper .oc-band{background:#fff;border:1px solid #111;border-bottom:0;text-align:center;font-weight:700;padding:5px}.oc-paper .oc-sign{height:95px;display:flex;justify-content:space-around;align-items:flex-end;gap:25px;padding-bottom:8px}.oc-paper .oc-sign>div{min-width:40%;text-align:center;border-top:1px solid #111;padding-top:5px}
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
 <table><tbody><tr><td style={{width:'65%'}}><div className="oc-brand"><img src="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABMNDhEODBMRDxEVFBMXHTAfHRoaHToqLCMwRT1JR0Q9Q0FMVm1dTFFoUkFDX4JgaHF1e3x7SlyGkIV3j214e3b/2wBDARQVFR0ZHTgfHzh2T0NPdnZ2dnZ2dnZ2dnZ2dnZ2dnZ2dnZ2dnZ2dnZ2dnZ2dnZ2dnZ2dnZ2dnZ2dnZ2dnZ2dnb/wAARCACHAIcDASIAAhEBAxEB/8QAGgABAAMBAQEAAAAAAAAAAAAAAAMEBQYCAf/EADIQAAEEAQIEBAQGAgMAAAAAAAEAAgMEEQUSEyExQQZRYXEUIlKhMjOBkbHwFcEmQtH/xAAXAQEBAQEAAAAAAAAAAAAAAAAAAQID/8QAHhEBAQEAAwACAwAAAAAAAAAAAAERAhIhEzFBUWH/2gAMAwEAAhEDEQA/AO1REQEREBERAREQEREBERAREQEREBERAREQEREBERAREQEREBERAREQEREBFQuatFUscAxTSP27jw25wFZqWorkDZoTlh8xghGZyluJkRRzTxwAGV4aHENGe5PZGkiJlEBERAREQEREBERARFg+K9TdTqNrwu2yzZyR1De/7oluTU17xNQpyGMF8zxyIjHIH3Umla9V1OUxRtkjlAzteOo9FX0DRIK1FklmFj55BuO8Z2g9l7q6FU0u0+8JngNDiQ7G1oKjM7faJwuS63cfSMQLGtYTJnly7YUIrRwWhQt2XRwtj4pIds4jyefP0VzRtWg1KxZEFfhFuHF5xl/YEqpqOt1nWpoX6a602u7DngAgfbkpjneEzdRb5ZNPbG2zmPju4Ykk2OljHqvkjILEGnEyTRxvkc08STO0D1/wBq9a1KhJorLrq7ZYg4NbG4AEHphRVdYqXLEVG1p7oN35QkaCM/tyTE6f14k4U0lsW7ckQrfJEwPwcAfi9SVsaU6Z+nQOsZMhbzz1Pl9llWtTrO1GWOPSn3JYCA57Gg4Klua++m1pfp1jG0OeTya3PbPRWNcZ1u2ttFhxeIpHwyTyadNFCxm/iOOAfIDlzypKWtWLb49umTsifz4rnDaB5qunaNhFiO8RxCjNbEDzEyURM5jMh9F9o+ImWbjKs1WatI/wDBv6FDtG0ixrXiGOKSVletNaEP5r2DDWfqtGhcjv1I7MQIa8dD1CLsWEREUXC+IJf+SOdZaTHG5ny+bOR/9XdKvaoVbhBs145SOhc3JCM8psYVjxO+eWODSIDLI7rxGn7DP3Xy9NZ1iyzS43NxGN1p7OTSfpHpn+8lv1qVao0ivBHED12txlK1OCoHCvCyMOOXbR1KiZfy5nSZ2UNQ1h+1rWwsyGjoMHoqwNqnoUU7ZBG29K7jPLcnB5D/AGV101CtOx7ZII3B5y7ljd35+a9vrQyRCJ8THRjGGFoIH6IdHMT0oxd03R4XF8bCZpXfV3/gfdea8jp9Qt3tSnBk07O2IDA74+66eOlXindOyJglcA0vA54HZfTVgLnuMMZc/wDEdo+b3Q6uR0KOGy8F2qTRWpnlz4Ysjd7nHutbxKTZfT02PmZ5AX+jR/fstSb4WhE6cxMYGjqxgBPoq7dTia577NaSu9rNwL2jLm+hH8InkmVl+LbMbIa1APEbXuDnn6WjkP76KF0telo9mxU1GxaBbwGB+Q1pPkPZajNSp2ZT8TVDDtLmula05A/vRe23YC2ITUHRVnuGx72t25PTl2Ull9ibLd1itqbrek6UByibx5h6nnz/AI/VfIDPcsXr1qXfaotc2OJrcYPPB/la7btaKea5FRkcwnbJZGOeOXvhWp5q9UslhgbJNYOGiMAF/fJPkqeftzVS5E3w98BS3S3rLiHta05GT1J9l1em1BSoQ1x/0bgnzPf7qGvai+CntMrtjMZduaMAnb6rzokrpq80jiTumcQCc4Hki8bNkaKIiroIiICIiAiIgIiIK96qLlZ0RcWEkFrh2I5gqo7T7Vpj2XrILS3aGxNwM/UfVaaJjN4yubs6M+vUnmmkjPDjO0MbjJ8z+60fg7VtsbbE0fwwIdsYwguxzAJWhNEyeF8Uoyx4wR5hemtDWho6AYWZxk8jPxzWX/jbUUElaCeP4ZwcA17Dubntn9VJT0+WKdktiVr+FGI42tGAB3PutFFcXpGW7TbAbNDDZayvK4lwLMuGeoBU9KlJSke2OUGu4lwYW/MD7+SuomLOEl0REVaEREBERAREQEREBERAREQEREBERAREQEREBERAREQEREBERAREQEREBERAREQf/Z" alt="Logomarca Posto Carreteiro Copasul" /></div><strong>{buyer.name}</strong><div>{buyer.address}</div><div>{buyer.city} · CEP {buyer.cep}</div><div>CNPJ: {buyer.cnpj} · IE: {buyer.ie}</div><div>Telefone: {buyer.phone}</div></td><td style={{textAlign:'center',verticalAlign:'middle'}}><strong>ORDEM DE COMPRA</strong><div>Nº {order.number}</div><div>Emissão: {dateLabel}</div></td></tr></tbody></table>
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
