export function printReport([title,...lines]){
 const f=document.createElement('iframe')
 f.title=title
 f.style.cssText='position:fixed;left:-200vw;width:800px;height:1000px'
 document.body.appendChild(f)
 const d=f.contentDocument,w=f.contentWindow
 d.title=title
 d.body.style.cssText='font:11pt/1.4 Arial;color:#142e25'
 for(const [index,line] of [title,...lines].entries()){
  const el=d.createElement(index?'p':'h1')
  el.textContent=line
  el.style.breakInside='avoid'
  d.body.appendChild(el)
 }
 w.addEventListener('afterprint',()=>setTimeout(()=>f.remove(),500),{once:true})
 w.focus()
 w.print()
}