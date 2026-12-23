export const cityKey=(uf,name)=>uf+name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'')
export function nearby(index,place,rows){
 if(!place||!Number.isFinite(place.lat))return []
 const rad=Math.PI/180
 const found=new Map()
 for(const row of rows){
  const key=cityKey(row.uf,row.city)
  const point=index.get(key)
  if(!Number.isFinite(point?.lat)||point===place||found.has(key))continue
  const a=Math.sin((point.lat-place.lat)*rad/2)**2+Math.cos(place.lat*rad)*Math.cos(point.lat*rad)*Math.sin((point.lon-place.lon)*rad/2)**2
  const km=12742*Math.asin(Math.sqrt(a))
  if(km<=300)found.set(key,{...row,km})
 }
 return [...found.values()].sort((a,b)=>a.km-b.km).slice(0,3)
}
