'use client';
import {useEffect,useState,useRef} from 'react';
import {supabase} from '../../lib/supabase';
const brl=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export default function NexusPoster({companyId}){
 const [logo,setLogo]=useState(''),[showLogo,setShowLogo]=useState(true),[titleSize,setTitleSize]=useState(36),[nameSize,setNameSize]=useState(30),[priceSize,setPriceSize]=useState(62),[accent,setAccent]=useState('#047857'),[showBorder,setShowBorder]=useState(true),[products,setProducts]=useState([]),[query,setQuery]=useState(''),[category,setCategory]=useState('all'),[productId,setProductId]=useState(''),[name,setName]=useState(''),[price,setPrice]=useState(''),[headline,setHeadline]=useState('PROMOÇÃO'),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{let live=true;setLoading(true);setProducts([]);setProductId('');setError('');(async()=>{try{const all=[];for(let start=0;start<10000;start+=500){const {data,error:e}=await supabase.from('nexus_stock_items').select('id,code,name,category').eq('company_id',companyId).eq('active',true).order('name').range(start,start+499);if(e)throw e;all.push(...(data||[]));if((data||[]).length<500)break}if(live)setProducts(all)}catch(e){if(live)setError(e.message)}finally{if(live)setLoading(false)}})();return()=>{live=false}},[companyId]);
 const [logoScale,setLogoScale]=useState(35),[positions,setPositions]=useState({logo:{x:50,y:17},head:{x:50,y:37},name:{x:50,y:51},price:{x:50,y:65}}),[selectedElement,setSelectedElement]=useState('');
 const dragRef=useRef(null);
 const move=(key,x,y)=>setPositions(prev=>({...prev,[key]:{x:Math.max(8,Math.min(92,x)),y:Math.max(6,Math.min(94,y))}}));
 const startDrag=(e,key)=>{e.preventDefault();setSelectedElement(key);e.currentTarget.setPointerCapture(e.pointerId);dragRef.current={key,startX:e.clientX,startY:e.clientY,initial:positions[key],rect:e.currentTarget.parentElement.getBoundingClientRect()}};
 const onDrag=e=>{const d=dragRef.current;if(!d)return;move(d.key,d.initial.x+(e.clientX-d.startX)/d.rect.width*100,d.initial.y+(e.clientY-d.startY)/d.rect.height*100)};
 const endDrag=()=>{dragRef.current=null};
 const categories=[...new Set(products.map(p=>p.category||'Sem categoria'))].sort();
 const shown=products.filter(p=>(category==='all'||(p.category||'Sem categoria')===category)&&(p.name+' '+p.code).toLowerCase().includes(query.toLowerCase())).slice(0,200);
 const selected=products.find(p=>p.id===productId);
 const valid=price.trim()!==''&&Number.isFinite(Number(price))&&Number(price)>=0&&name.trim().length>0;
 const loadLogo=e=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith('image/')){setError('Selecione uma imagem válida.');return}if(file.size>2*1024*1024){setError('A imagem deve ter no máximo 2 MB.');return}setError('');const reader=new FileReader();reader.onload=()=>setLogo(String(reader.result||''));reader.readAsDataURL(file)};
 const print=()=>{if(!valid)return;
  const escapeHtml=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const image=showLogo&&logo&&/^data:image\/(png|jpeg|webp);base64,/.test(logo)?'<img class="logo" src="'+logo+'" alt="Logomarca"/>':'';
  const placed=(key,content,cls)=>'<div class="placed '+cls+'" style="left:'+positions[key].x+'%;top:'+positions[key].y+'%">'+content+'</div>';
  const html=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/><title>Cartaz de promoção</title><style>
  @page{size:A4 portrait;margin:0}
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;width:210mm;height:297mm;background:#fff}
  body{-webkit-print-color-adjust:exact;print-color-adjust:exact;font-family:Arial,Helvetica,sans-serif}
  .sheet{position:relative;width:210mm;height:297mm;overflow:hidden;border:${showBorder?'1.2mm solid '+accent:'none'};background:#fff}
  .placed{position:absolute;transform:translate(-50%,-50%);width:90%;text-align:center} .placed.logo-wrap{width:90%;max-width:90%;display:flex;justify-content:center;align-items:center} .logo{display:block;width:${logoScale/90*100}%;height:auto;max-width:100%;max-height:65mm;object-fit:contain}
  .head{font-size:${titleSize*1.65}px;color:${accent};font-weight:900;text-transform:uppercase;line-height:1.12;overflow-wrap:anywhere;margin:0}
  .name{font-size:${nameSize*1.65}px;color:#111827;font-weight:800;text-transform:uppercase;line-height:1.15;overflow-wrap:anywhere;margin:0}
  .price{font-size:${priceSize*1.65}px;color:#111827;font-weight:900;line-height:1.08;overflow-wrap:anywhere;margin:0}
  @media print{html,body{width:210mm;height:297mm}.sheet{break-inside:avoid;page-break-inside:avoid}}
  </style></head><body><main class="sheet">${image?placed("logo",image,"logo-wrap"):""}${placed("head",escapeHtml(headline||"PROMOÇÃO"),"head")}${placed("name",escapeHtml(name||"NOME DO PRODUTO"),"name")}${placed("price",escapeHtml(brl(Number(price))),"price")}</main></body></html>`;
  const frame=document.createElement('iframe');frame.setAttribute('title','Impressão do cartaz A4');frame.style.cssText='position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none';document.body.appendChild(frame);
  const doc=frame.contentDocument;doc.open();doc.write(html);doc.close();
  const cleanup=()=>{setTimeout(()=>frame.remove(),1500)};
  frame.contentWindow.addEventListener('afterprint',cleanup,{once:true});
  const start=()=>{try{frame.contentWindow.focus();frame.contentWindow.print()}catch(e){setError('Não foi possível abrir a impressão: '+e.message);frame.remove()}};
  if(image){const img=doc.querySelector('img');if(img&&!img.complete){img.addEventListener('load',start,{once:true});img.addEventListener('error',start,{once:true});return}}
  setTimeout(start,100);
 };
 return <section className="space-y-5">
 <div className="panel"><h2 className="text-xl font-semibold">Gerador de Cartazes</h2><p className="small mt-2">Personalize o cartaz em A4 e veja as alterações imediatamente. Os preços informados não modificam o estoque nem o setor Comercial.</p></div>
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 <div className="grid lg:grid-cols-2 gap-4 items-start"><div className="panel space-y-3"><h3 className="font-semibold">Montar cartaz de promoção</h3>
 <label className="block text-sm">Pesquisar produto<input className="field mt-1" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nome ou código"/></label>
 <label className="block text-sm">Categoria<select className="field mt-1" value={category} onChange={e=>{setCategory(e.target.value);setProductId('')}}><option value="all">Todas as categorias</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}</select></label>
 <label className="block text-sm">Produto<select className="field mt-1" value={productId} onChange={e=>{const p=products.find(x=>x.id===e.target.value);setProductId(e.target.value);if(p)setName(p.name)}}><option value="">{loading?'Carregando...':'Selecione um produto'}</option>{shown.map(p=><option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}</select></label>
 {shown.length===200&&<p className="small">Mostrando até 200 opções. Refine a pesquisa.</p>}
 <label className="block text-sm">Título do cartaz<input className="field mt-1" maxLength={50} value={headline} onChange={e=>setHeadline(e.target.value)}/></label>
 <label className="block text-sm">Nome no cartaz<input className="field mt-1" maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label>
 <label className="block text-sm">Preço promocional (R$)<input className="field mt-1" type="number" min="0" step="0.01" value={price} onChange={e=>setPrice(e.target.value)}/></label>
 <div className="border-t border-[var(--nx-outline)] pt-4 space-y-3"><h3 className="font-semibold">Personalização do cartaz</h3>
 <label className="block text-sm">Logomarca BR Mania (PNG, JPG ou WebP até 2 MB)<input className="field mt-1" type="file" accept="image/png,image/jpeg,image/webp" onChange={loadLogo}/></label>
 <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showLogo} onChange={e=>setShowLogo(e.target.checked)}/> Exibir logomarca no cartaz</label>
 {logo&&<button type="button" className="secondary text-sm" onClick={()=>setLogo('')}>Remover logomarca</button>}
 <label className="block text-sm">Tamanho da logomarca: {logoScale}%<input className="w-full accent-nexus-500" type="range" min="10" max="90" value={logoScale} onChange={e=>setLogoScale(Number(e.target.value))}/></label>
 <label className="block text-sm">Tamanho do título: {titleSize}px<input className="w-full accent-nexus-500" type="range" min="18" max="64" value={titleSize} onChange={e=>setTitleSize(Number(e.target.value))}/></label>
 <label className="block text-sm">Tamanho do nome: {nameSize}px<input className="w-full accent-nexus-500" type="range" min="16" max="58" value={nameSize} onChange={e=>setNameSize(Number(e.target.value))}/></label>
 <label className="block text-sm">Tamanho do preço: {priceSize}px<input className="w-full accent-nexus-500" type="range" min="32" max="112" value={priceSize} onChange={e=>setPriceSize(Number(e.target.value))}/></label>
 <label className="flex items-center gap-3 text-sm">Cor de destaque<input type="color" value={accent} onChange={e=>setAccent(e.target.value)} aria-label="Cor de destaque do cartaz"/><span>{accent}</span></label>
 <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showBorder} onChange={e=>setShowBorder(e.target.checked)}/> Exibir borda</label>
 <button type="button" className="secondary text-sm" onClick={()=>{setTitleSize(36);setNameSize(30);setPriceSize(62);setAccent('#047857');setShowBorder(true);setShowLogo(true);setLogoScale(35);setPositions({logo:{x:50,y:17},head:{x:50,y:37},name:{x:50,y:51},price:{x:50,y:65}})}}>Restaurar estilo padrão</button>
 </div>
 <button type="button" className="primary w-full" disabled={!valid} onClick={print}>Imprimir / Salvar como PDF</button>
 {selected&&<p className="small">Produto do estoque: {selected.code}. O preço promocional não é salvo no cadastro.</p>}
 </div>
 <div className="panel space-y-3 lg:sticky lg:top-4"><h3 className="font-semibold">Pré-visualização automática A4</h3><div className="mx-auto w-full max-w-[480px]">
 <div id="nexus-poster-print" style={{border:showBorder?'4px solid '+accent:'4px solid transparent',aspectRatio:'210 / 297',containerType:'inline-size',position:'relative',touchAction:'none'}} className="bg-white text-slate-900 overflow-hidden">
 {[
  ...(showLogo&&logo?[{key:'logo',content:<img src={logo} alt="Logomarca do cartaz" draggable={false} style={{width:(logoScale/90*100)+'%',height:'auto',maxWidth:'100%',maxHeight:'65cqw',objectFit:'contain',pointerEvents:'none'}}/>}]:[]),
  {key:'head',content:<span className="font-black uppercase leading-tight" style={{fontSize:(titleSize/480*100)+'cqw',color:accent,overflowWrap:'anywhere'}}>{headline||'PROMOÇÃO'}</span>},
  {key:'name',content:<span className="font-bold uppercase leading-tight" style={{fontSize:(nameSize/480*100)+'cqw',overflowWrap:'anywhere'}}>{name||'NOME DO PRODUTO'}</span>},
  {key:'price',content:<span className="font-black leading-none" style={{fontSize:(priceSize/480*100)+'cqw',overflowWrap:'anywhere'}}>{valid?brl(Number(price)):'R$ 0,00'}</span>}
 ].map(item=><div key={item.key} onPointerDown={e=>startDrag(e,item.key)} onPointerMove={onDrag} onPointerUp={endDrag} onPointerCancel={endDrag} style={{position:'absolute',left:positions[item.key].x+'%',top:positions[item.key].y+'%',transform:'translate(-50%,-50%)',width:'90%',maxWidth:'90%',textAlign:'center',cursor:'grab',userSelect:'none',touchAction:'none',outline:selectedElement===item.key?'1px dashed #94a3b8':'none',padding:'4px'}}>{item.content}</div>)}
 </div></div><p className="small">Arraste a logomarca, o título, o produto ou o preço para posicioná-los. O PDF mantém as posições. Na impressão, escolha papel A4 e desative cabeçalhos e rodapés do navegador.</p></div></div></section>;
}
