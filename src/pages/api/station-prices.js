import {collectStations} from '../../lib/anp.mjs'
let current,pending,expires=0
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).end()
 if(Date.now()>expires){
  try{
   pending ||= collectStations().finally(()=>{pending=null})
   current=await pending
   expires=Date.now()+3600000
  }catch{
   if(!current)return res.status(503).json({error:'ANP indisponível'})
   return res.json({...current,offline:true})
  }
 }
 res.setHeader('Cache-Control','public, s-maxage=21600, stale-while-revalidate=3600')
 return res.json(current)
}
