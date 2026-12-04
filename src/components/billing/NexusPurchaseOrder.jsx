import {useMemo,useState} from 'react';
const buyer={name:'COPASUL COMERCIO VAREJISTAS DE COMBUSTIVEIS',cnpj:'48.657.758/0001-23',ie:'284781150',address:'RUA PROL. 11 DE JUNHO, 1500 - CENTRO',city:'MARACAJU - MS',cep:'79150-000',phone:'(67) 3454-2070'};
const money=n=>Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const blank=()=>({description:'',unit:'UN',quantity:'1',price:''});
export default function NexusPurchaseOrder({onNavigate}){
 const [order,setOrder]=useState({number:'',date:new Date().toISOString().slice(0,10),delivery:'',payment:'',notes:''});
 const [supplier,setSupplier]=useState({name:'',document:'',ie:'',address:'',city:'',phone:'',email:''});
 const [items,setItems]=useState([blank()]);
 const [preview,setPreview]=useState(false);
 const total=useMemo(()=>items.reduce((sum,i)=>sum+(Number(i.quantity)||0)*(Number(i.price)||0),0),[items]);
 const change=(setter,key,value)=>setter(old=>({...old,[key]:value}));
 const itemChange=(index,key,value)=>setItems(old=>old.map((i,j)=>j===index?{...i,[key]:value}:i));
 const valid=order.number.trim()&&supplier.name.trim()&&items.some(i=>i.description.trim()&&Number(i.quantity)>0&&Number(i.price)>=0&&i.price!=='');
 const dateLabel=order.date?order.date.split('-').reverse().join('/'):'';
 return <div className="space-y-5">
 <style jsx global>{`
 .oc-paper{background:#fff;color:#000;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.3;width:100%;max-width:794px;margin:auto;padding:15mm 12mm;min-height:275mm;box-sizing:border-box}
 .oc-paper *{box-sizing:border-box}.oc-paper table{width:100%;border-collapse:collapse;table-layout:fixed}.oc-paper th,.oc-paper td{border:1px solid #111;padding:5px 6px;vertical-align:top;overflow-wrap:anywhere}.oc-paper th{font-weight:700;background:#fff;text-align:left}.oc-paper .oc-heading{border:1px solid #111;text-align:center;padding:7px;font-weight:700;font-size:16px}.oc-paper .oc-band{background:#fff;border:1px solid #111;border-bottom:0;text-align:center;font-weight:700;padding:5px}.oc-paper .oc-sign{height:95px;display:flex;justify-content:space-around;align-items:flex-end;gap:25px;padding-bottom:8px}.oc-paper .oc-sign>div{min-width:40%;text-align:center;border-top:1px solid #111;padding-top:5px}
 @media print{ @page{size:A4 portrait;margin:0} html,body,#__next{background:white!important;color:black!important;margin:0!important;padding:0!important;overflow:visible!important;height:auto!important} body *{visibility:hidden!important} .oc-paper,.oc-paper *{visibility:visible!important}.oc-paper{position:absolute!important;top:0!important;left:0!important;max-width:none!important;width:210mm!important;min-height:297mm!important;padding:12mm!important;margin:0!important;box-shadow:none!important;border:none!important}.oc-paper tr{break-inside:avoid}.oc-paper .oc-sign{break-inside:avoid} }
 `}</style>
 <div className="panel space-y-2"><h2 className="text-xl font-bold">Gerador de Ordem de Compra — COPASUL</h2><p className="small">Preencha os dados do fornecedor e os itens. O documento para impressão será preto e branco, em A4, com quadros e espaço para assinaturas. Não é um documento fiscal eletrônico.</p></div>
 <div className="grid gap-4 lg:grid-cols-2">
 <section className="panel space-y-3"><h3 className="font-semibold">Dados da ordem</h3>
 <label className="block text-sm">Número da ordem<input className="field mt-1 w-full" value={order.number} onChange={e=>change(setOrder,'number',e.target.value)} placeholder="Ex.: OC-0001"/></label>
 <label className="block text-sm">Data de emissão<input type="date" className="field mt-1 w-full" value={order.date} onChange={e=>change(setOrder,'date',e.target.value)}/></label>
 <label className="block text-sm">Prazo de entrega<input className="field mt-1 w-full" value={order.delivery} onChange={e=>change(setOrder,'delivery',e.target.value)}/></label>
 <label className="block text-sm">Condição de pagamento<input className="field mt-1 w-full" value={order.payment} onChange={e=>change(setOrder,'payment',e.target.value)}/></label>
 <label className="block text-sm">Observações<textarea className="field mt-1 w-full" rows={3} value={order.notes} onChange={e=>change(setOrder,'notes',e.target.value)}/></label>
 </section>
 <section className="panel space-y-3"><h3 className="font-semibold">Fornecedor</h3>
 {[[ 'name','Razão social'],['document','CNPJ / CPF'],['ie','Inscrição estadual'],['address','Endereço'],['city','Cidade / UF'],['phone','Telefone'],['email','E-mail']].map(([key,label])=><label key={key} className="block text-sm">{label}<input className="field mt-1 w-full" value={supplier[key]} onChange={e=>change(setSupplier,key,e.target.value)}/></label>)}
 </section></div>
 <section className="panel space-y-3"><h3 className="font-semibold">Itens da compra</h3>{items.map((item,index)=><div key={index} className="grid grid-cols-2 md:grid-cols-[2fr_.7fr_.7fr_1fr_auto] gap-2 items-end border-b border-[#294236] pb-3">
 <label className="text-sm col-span-2 md:col-span-1">Descrição<input className="field mt-1 w-full" value={item.description} onChange={e=>itemChange(index,'description',e.target.value)}/></label>
 <label className="text-sm">Unidade<input className="field mt-1 w-full" value={item.unit} onChange={e=>itemChange(index,'unit',e.target.value)}/></label>
 <label className="text-sm">Quantidade<input type="number" min="0.001" step="any" className="field mt-1 w-full" value={item.quantity} onChange={e=>itemChange(index,'quantity',e.target.value)}/></label>
 <label className="text-sm">Valor unitário (R$)<input type="number" min="0" step="0.01" className="field mt-1 w-full" value={item.price} onChange={e=>itemChange(index,'price',e.target.value)}/></label>
 <button type="button" className="secondary" disabled={items.length===1} onClick={()=>setItems(old=>old.filter((_,j)=>j!==index))}>Remover</button></div>)}
 <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" className="secondary" onClick={()=>setItems(old=>[...old,blank()])}>+ Adicionar item</button><strong>Total: {money(total)}</strong></div>
 </section>
 <div className="flex flex-wrap gap-3"><button type="button" className="primary" disabled={!valid} onClick={()=>setPreview(true)}>Visualizar documento</button>{preview&&<button type="button" className="secondary" onClick={()=>window.print()}>Imprimir / Salvar como PDF</button>}{preview&&<button type="button" className="secondary" onClick={()=>setPreview(false)}>Ocultar prévia</button>}</div>
 {!valid&&<p className="small">Para visualizar, informe o número da ordem, a razão social do fornecedor e pelo menos um item com quantidade e preço.</p>}
 {preview&&<div className="overflow-x-auto rounded-lg bg-white py-3"><article className="oc-paper" aria-label="Prévia da Ordem de Compra">
 <table><tbody><tr><td style={{width:'65%'}}><strong>{buyer.name}</strong><div>{buyer.address}</div><div>{buyer.city} · CEP {buyer.cep}</div><div>CNPJ: {buyer.cnpj} · IE: {buyer.ie}</div><div>Telefone: {buyer.phone}</div></td><td style={{textAlign:'center',verticalAlign:'middle'}}><strong>ORDEM DE COMPRA</strong><div>Nº {order.number}</div><div>Emissão: {dateLabel}</div></td></tr></tbody></table>
 <div className="oc-heading">ORDEM DE COMPRA — COPASUL</div>
 <div className="oc-band">DADOS DO COMPRADOR</div><table><tbody><tr><td><strong>Razão social:</strong> {buyer.name}</td><td><strong>CNPJ:</strong> {buyer.cnpj}</td></tr><tr><td><strong>Endereço:</strong> {buyer.address} — {buyer.city}</td><td><strong>IE:</strong> {buyer.ie}</td></tr></tbody></table>
 <div className="oc-band">DADOS DO FORNECEDOR</div><table><tbody><tr><td><strong>Razão social:</strong> {supplier.name}</td><td><strong>CNPJ/CPF:</strong> {supplier.document||'—'}</td></tr><tr><td><strong>Endereço:</strong> {supplier.address||'—'} — {supplier.city||'—'}</td><td><strong>IE:</strong> {supplier.ie||'—'}</td></tr><tr><td><strong>Telefone:</strong> {supplier.phone||'—'}</td><td><strong>E-mail:</strong> {supplier.email||'—'}</td></tr></tbody></table>
 <div className="oc-band">PRODUTOS / SERVIÇOS</div><table><thead><tr><th style={{width:'7%'}}>ITEM</th><th>DESCRIÇÃO</th><th style={{width:'10%'}}>UN.</th><th style={{width:'12%'}}>QTD.</th><th style={{width:'17%'}}>V. UNIT.</th><th style={{width:'18%'}}>V. TOTAL</th></tr></thead><tbody>{items.filter(i=>i.description.trim()).map((i,j)=><tr key={j}><td>{j+1}</td><td>{i.description}</td><td>{i.unit}</td><td>{i.quantity}</td><td>{money(i.price)}</td><td>{money((Number(i.quantity)||0)*(Number(i.price)||0))}</td></tr>)}<tr><td colSpan={5} style={{textAlign:'right'}}><strong>VALOR TOTAL</strong></td><td><strong>{money(total)}</strong></td></tr></tbody></table>
 <div className="oc-band">CONDIÇÕES COMERCIAIS</div><table><tbody><tr><td><strong>Prazo de entrega:</strong> {order.delivery||'—'}</td><td><strong>Pagamento:</strong> {order.payment||'—'}</td></tr><tr><td colSpan={2} style={{minHeight:60}}><strong>Observações:</strong><div style={{whiteSpace:'pre-wrap',minHeight:42}}>{order.notes||'—'}</div></td></tr></tbody></table>
 <div className="oc-band">ASSINATURAS</div><div style={{border:'1px solid #111',borderTop:0}} className="oc-sign"><div>Responsável pela compra — COPASUL</div><div>Fornecedor / Recebimento</div></div>
 <p style={{textAlign:'center',fontSize:9,marginTop:12}}>Documento comercial gerado pelo NEXUS · Não substitui documento fiscal.</p>
 </article></div>}
 </div>;
}
