import Papa from 'papaparse'
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).end()
 const get=async url=>{
  const r=await fetch(url,{signal:AbortSignal.timeout(6500)})
  if(!r.ok)throw Error('Fonte indisponível')
  return r.text()
 }
 const [ibge,base]=await Promise.allSettled([
 get('https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado').then(JSON.parse),
 get('https://smargiassi.com.br/dados/mapa-prisional-brasil.csv').then(t=>Papa.parse(t,{header:true,skipEmptyLines:true}).data)
 ])
 const cities=new Map()
 if(Array.isArray(ibge.value))for(const r of ibge.value)if(r['UF-sigla']&&r['municipio-nome'])cities.set(String(r['municipio-id']),[r['UF-sigla'],r['municipio-nome'],''])
 if(Array.isArray(base.value))for(const r of base.value){
  if(!r.uf||!r.municipio||!r.comarca||!r.codigo_ibge)continue
  const district=r.comarca.replace(/^comarca (?:de |da |do )?/i,'').replace(/\s*\(TJ[A-Z]+\)$/,'').trim()
  const row=cities.get(r.codigo_ibge)||[r.uf,r.municipio]
  cities.set(r.codigo_ibge,[row[0],row[1],district])
 }
 const rows=[...cities.values()]
 res.setHeader('Cache-Control',rows.length>5000&&rows.some(r=>r[2])?'public, s-maxage=86400, stale-while-revalidate=604800':'public, s-maxage=300')
 res.json(rows)
}