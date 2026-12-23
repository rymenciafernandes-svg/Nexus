import {source,parse} from './anp.mjs'
const get=async url=>{
 const response=await fetch(url,{signal:AbortSignal.timeout(10000)})
 if(!response.ok)throw Error('HTTP '+response.status)
 return response
}
export async function history(){
 const page=await (await get(source)).text()
 const files=[...page.matchAll(/https:\/\/www\.gov\.br\/anp\/[\w./-]+\/resumo_semanal_lpc_(\d{4}-\d\d-\d\d)_(\d{4}-\d\d-\d\d)\.xlsx/gi)]
 const dates=[...new Map(files.map(m=>[m[2],m])).values()].sort((a,b)=>b[2].localeCompare(a[2])).slice(0,8)
 const latest=new Map()
 let weeks=0
 for(let i=0;i<dates.length;i+=3){
  const batch=await Promise.allSettled(dates.slice(i,i+3).map(async ([url,start,end])=>{
   const rows=parse(new Uint8Array(await (await get(url)).arrayBuffer()))
   return rows.map(({uf,city,product,price})=>({uf,city,product,price,end,url}))
  }))
  for(const b of batch)if(b.value?.length){
   weeks++
   for(const r of b.value){
    const key=[r.uf,r.city,r.product].join('|')
    if(!latest.has(key))latest.set(key,r)
   }
  }
 }
 if(!weeks)throw Error('Histórico indisponível')
 const items=[...latest.values()]
 console.log('Municipios historico',weeks,new Set(items.map(x=>x.uf+x.city)).size,items.length)
 return {weeks,items}
}
export async function cities(){
 const coords=await get('https://raw.githubusercontent.com/kelvins/municipios-brasileiros/main/json/municipios.json').then(r=>r.json()).catch(()=>[])
 const points=new Map(coords.map(r=>[String(r.codigo_ibge),[r.latitude,r.longitude]]))
 const places=await (await get('https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado')).json()
 const rows=places.map(r=>[r['UF-sigla'],r['municipio-nome'],...(points.get(String(r['municipio-id']))||[])])
 if(rows.length<5500)throw Error('Cadastro incompleto')
 console.log('Municipios IBGE',rows.length,points.size,rows.find(r=>r[1]==='Maracaju'))
 return rows
}
