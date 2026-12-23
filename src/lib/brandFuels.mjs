export const source='https://economizaalagoas.sefaz.al.gov.br/combustivel.htm?codTipoCombustivel=2'
export function identify(title){
 const t=title.toUpperCase()
 if(!/\bGAS(?:OLINA)?\b/.test(t)||/DIESEL|ETANOL|GNV|GLP/.test(t))return
 if(/\bGRID\b/.test(t))return 'Petrobras Grid'
 if(/\bPODIUM\b/.test(t))return 'Petrobras Podium'
 if(/\bOCTA[\s-]*PRO\b/.test(t))return 'Ipiranga Octapro'
 if(/\bV[\s-]*POWER\b/.test(t))return /\bRACING\b/.test(t)?'Shell V-Power Racing':'Shell V-Power'
}
export function parse(html){
 const rows=new Map()
 for(const card of html.split(/<h6\b[^>]*>/i).slice(1)){
  const title=card.split('</h6>')[0].trim()
  const brand=identify(title)
  if(!brand)continue
  const value=card.match(/class="valor_ultima_venda">\s*R\$\s*(\d{1,2}[,.]\d{2,3})\s*<\/span>/i)
  const details=card.match(/class="cartao_contribuinte_bloco_esquerdo">([\s\S]*?)<\/div>/i)
  if(!value||!details||!/>LITRO</i.test(card))continue
  const [station,address,place]=details[1].split(/<br\s*\/?>/i).map(s=>s.replace(/\s+/g,' ').replace(/&amp;/g,'&').trim())
  const city=place?.split(',')[0].trim()
  const price=Number(value[1].replace(',','.'))
  if(!station||!address||!city||!price)continue
  const key=[brand,city,station,address,price].join('|')
  rows.set(key,{brand,city,station,address,price,uf:'AL',title})
 }
 return [...rows.values()].sort((a,b)=>a.price-b.price)
}
export async function collectBrands(){
 const res=await fetch(source,{signal:AbortSignal.timeout(12000)})
 if(!res.ok)throw Error(String(res.status))
 const html=await res.text()
 if(!html.includes('valor_ultima_venda'))throw Error('Formato desconhecido')
 return {source,items:parse(html),at:new Date().toISOString()}
}
