const aliases={
 'purchase-order':'oc ordem de compra fornecedor',
 'fuel-quality':'boletim boletins conformidade combustível diesel gasolina etanol laudo',
 'commercial-market':'mapa cotação comarca cotações',
 'billing-invoices':'nf nfe nota fiscal',
 'billing-xml':'xml nfe nota fiscal',
 'schedules':'escalas folgas frentista 5x2',
 'schedules-convenience':'escalas folgas br mania 5x2',
 'stock':'inventário estoque contagem',
 'expiry':'validade vencimentos produtos',
 'settings':'tema cores aparência',
 'administration':'usuários permissões acesso',
 'commercial-sim':'simulador margem lucro',
 'commercial-bulk':'alterar preços lote',
 home:'início'
}
const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
export function findModules(sections,query){
 const q=clean(query),terms=q.split(/\s+/)
 return sections.flatMap(({label:group,items})=>items.flatMap(([id,label,Icon])=>{
  if(id==='schedules-folder')return []
  const title=clean(label),extra=clean(aliases[id]||'')
  const words=(title+' '+extra+' '+clean(group)).split(/\s+/)
  if(!terms.every(term=>words.some(w=>w.startsWith(term))))return []
  const rank=title===q?0:title.startsWith(q)?1:extra.split(' ').includes(q)?2:title.includes(q)?3:4
  return [{id,label,Icon,group,rank}]
 })).sort((a,b)=>a.rank-b.rank)
}
