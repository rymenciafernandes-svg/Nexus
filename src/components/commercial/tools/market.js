export const regions={'Centro-Oeste':'DF GO MS MT','Norte':'AC AM AP PA RO RR TO','Nordeste':'AL BA CE MA PB PE PI RN SE','Sudeste':'ES MG RJ SP','Sul':'PR RS SC'}
export const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ')
export const median=values=>{
 const a=values.slice().sort((a,b)=>a-b),i=Math.floor(a.length/2)
 return a.length?(a.length%2?a[i]:(a[i-1]+a[i])/2):null
}
export function evaluate(quotes,products,{region,uf,district,city,days,channel,asOf}){
 const latest=new Map(),catalog=new Map(products.map(p=>[p.id,p]))
 for(const q of quotes){
  const age=(Date.parse(asOf)-Date.parse(q.observed))/86400000
  if(!Number.isFinite(age)||age<0||age>=days||!catalog.has(q.product_id)||!(+q.price>0))continue
  if(region&&!regions[region].split(' ').includes(q.uf)||uf&&q.uf!==uf||district&&norm(q.district)!==norm(district)||city&&norm(q.city)!==norm(city))continue
  const menu=norm(q.source).includes('cardapio')
  if(channel==='regional'?!q.regional:channel&&(channel==='menu')!==menu)continue
  const key=JSON.stringify([q.product_id,q.uf,norm(q.city),norm(q.source)])
  if(!latest.has(key)||latest.get(key).observed<q.observed)latest.set(key,q)
 }
 const groups=new Map()
 for(const q of latest.values()){
  if(!groups.has(q.product_id))groups.set(q.product_id,[])
  groups.get(q.product_id).push(q)
 }
 return [...groups].map(([id,rows])=>{
  const p=catalog.get(id),prices=rows.map(q=>+q.price),ref=median(prices)
  const gap=+p.price>0?(p.price/ref-1)*100:null
  return {p,rows,ref,gap,lo:Math.min(...prices),hi:Math.max(...prices),margin:+p.cost>0?(1-p.cost/ref)*100:null}
 }).sort((a,b)=>b.rows.length-a.rows.length||Math.abs(b.gap)-Math.abs(a.gap))
}
export function priceHistory(quotes,product,filter){
 if(!product)return []
 const dates=new Map()
 for(const q of quotes)if(q.product_id===product.id){
  if(!dates.has(q.observed))dates.set(q.observed,[])
  dates.get(q.observed).push(q)
 }
 return [...dates].sort(([a],[b])=>b.localeCompare(a)).flatMap(([date,rows])=>
  evaluate(rows,[product],filter).map(v=>({date,ref:v.ref,count:v.rows.length})))
}
export function shade(rows,uf,price){
 const ref=median(rows.filter(r=>r.uf===uf).map(r=>Number(r.price)))
 if(!ref||!(price>0))return '#bdc7cb'
 return ref<price?'#81dab5':ref>price?'#faa68e':'#f4d982'
}
