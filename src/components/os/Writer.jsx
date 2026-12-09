import {useEffect, useRef, useState} from 'react';
import {Bold, Italic, Heading2, ImagePlus, List, Table, Printer, Eye} from 'lucide-react';

const allowed = new Set('P DIV BR B STRONG I EM U H1 H2 H3 UL OL LI BLOCKQUOTE TABLE TBODY THEAD TR TH TD IMG'.split(' '));
export function cleanMarkup(source) {
  const template = document.createElement('template');
  template.innerHTML = String(source || '');
  function copy(node, into, depth) {
    if (depth > 60) return;
    if (node.nodeType === Node.TEXT_NODE) { into.append(document.createTextNode(node.textContent)); return; }
    if (node.nodeType !== Node.ELEMENT_NODE || ['SCRIPT','STYLE','SVG','MATH','IFRAME','OBJECT','TEMPLATE'].includes(node.tagName)) return;
    let parent = into;
    if (allowed.has(node.tagName)) {
      const el = document.createElement(node.tagName.toLowerCase());
      if (node.tagName === 'IMG') {
        const src = node.getAttribute('src') || '';
        if (src.length > 300000 || !/^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/i.test(src)) return;
        el.src = src; el.alt = (node.getAttribute('alt') || 'Imagem').slice(0,120);
      }
      into.append(el); parent = el;
    }
    for (const child of node.childNodes) copy(child,parent,depth+1);
  }
  const container = document.createElement('div');
  for (const n of template.content.childNodes) copy(n,container,0);
  return container.innerHTML;
}
export function writerMarkup(f) {
  if (typeof f.html === 'string') return cleanMarkup(f.html);
  const content = document.createElement('div');
  for (const line of (f.body || '').split('\n')) {
    const tag = line.startsWith('# ') ? 'h2' : 'p';
    const el = document.createElement(tag);
    for (const part of (tag==='h2'?line.slice(2):line).split(/(\*\*[^*]+\*\*|\*[^*]+\*)/)) {
      const size = part.startsWith('**') && part.endsWith('**') ? 2 : part.startsWith('*') && part.endsWith('*') ? 1 : 0;
      if (size) { const span=document.createElement(size===2?'strong':'em'); span.textContent=part.slice(size,-size); el.append(span); }
      else el.append(document.createTextNode(part));
    }
    if (!line) el.append(document.createElement('br'));
    content.append(el);
  }
  return content.innerHTML;
}
async function imageData(file) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>5*1024*1024) throw new Error('Escolha uma imagem JPG, PNG ou WebP de até 5 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1,960 / bitmap.width,720 / bitmap.height);
    const canvas=document.createElement('canvas'); canvas.width=Math.max(1,Math.round(bitmap.width*scale)); canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    const src=canvas.toDataURL('image/webp',0.7);
    if (src.length>265000) throw new Error('A imagem ocupa espaço demais. Escolha uma versão menor.');
    return src;
  } finally { bitmap.close(); }
}
export function Writer({file, onChange, loadKey, report}) {
  const editor=useRef(null), selection=useRef(null), upload=useRef(null), latest=useRef(file);
  latest.current=file;
  const [preview,setPreview]=useState(false);
  useEffect(() => { editor.current.innerHTML=writerMarkup(latest.current); selection.current=null; },[loadKey]);
  const update=() => onChange({html:cleanMarkup(editor.current.innerHTML),body:editor.current.innerText});
  const remember=() => {
    const s=window.getSelection();
    if (s.rangeCount && editor.current.contains(s.anchorNode)) selection.current=s.getRangeAt(0).cloneRange();
  };
  const apply=(command,value) => {
    const el=editor.current; el.focus();
    if (selection.current && el.contains(selection.current.commonAncestorContainer)) {
      const s=window.getSelection(); s.removeAllRanges(); s.addRange(selection.current);
    }
    document.execCommand(command,false,value); remember(); update();
  };
  const addImage=async e => {
    const f=e.target.files[0]; e.target.value=''; if (!f) return;
    try {
      const img=document.createElement('img'); img.src=await imageData(f); img.alt=f.name.slice(0,120);
      apply('insertHTML',img.outerHTML);
    } catch (err) { report(err.message); }
  };
  const print=() => {
    const w=window.open('','_blank');
    if (!w) { report('Permita a abertura da janela de impressão.'); return; }
    w.opener=null; w.document.title=file.name;
    const title=w.document.createElement('h1'); title.textContent=file.name;
    const article=w.document.createElement('article'); article.innerHTML=writerMarkup(file);
    const style=w.document.createElement('style'); style.textContent='body{font:12pt system-ui;color:#111}img{max-width:100%;max-height:70vh}td,th{border:1px solid #777;padding:6px}table{border-collapse:collapse}';
    w.document.head.append(style); w.document.body.append(title,article);
    Promise.all(Array.from(article.querySelectorAll('img'),img=>img.decode().catch(()=>{}))).then(()=>w.print());
  };
  const table='<table><tbody><tr><th>Coluna 1</th><th>Coluna 2</th></tr><tr><td>Valor</td><td>Valor</td></tr></tbody></table><p><br></p>';
  return <div className="space-y-2">
    <div className="flex flex-wrap gap-1" role="toolbar" aria-label="Formatação do documento">
      {[[Bold,'Negrito','bold'],[Italic,'Itálico','italic'],[Heading2,'Título','formatBlock','h2'],[List,'Lista','insertUnorderedList'],[Table,'Tabela','insertHTML',table]].map(([Icon,label,cmd,arg]) =>
        <button key={label} type="button" className="secondary" title={label} aria-label={label} onMouseDown={e=>e.preventDefault()} onClick={()=>apply(cmd,arg)}><Icon size={16}/></button>)}
      <button className="secondary" title="Inserir imagem" aria-label="Inserir imagem" onMouseDown={e=>e.preventDefault()} onClick={()=>upload.current.click()}><ImagePlus size={16}/></button>
      <input type="file" hidden ref={upload} accept="image/png,image/jpeg,image/webp" onChange={addImage}/>
      <button className="secondary inline-flex items-center gap-1" onClick={()=>setPreview(!preview)}><Eye size={16}/> Prévia</button>
      <button className="secondary inline-flex items-center gap-1" onClick={print}><Printer size={16}/> Imprimir / PDF</button>
    </div>
    <div ref={editor} className="nx-paper" role="textbox" aria-label="Texto do documento" aria-multiline contentEditable suppressContentEditableWarning
      onInput={update} onKeyUp={remember} onMouseUp={remember} onBlur={remember}
      onDrop={e=>e.preventDefault()} onPaste={e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain')); update();}}/>
    {preview && <article aria-label="Prévia do documento" className="nx-paper" dangerouslySetInnerHTML={{__html:writerMarkup(file)}}/>}
  </div>;
}
