import {collect} from '../../lib/anp.mjs'
let cached,expires=0,pending
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).end()
 if(Date.now()>expires){
  try{
   pending ||= collect().finally(()=>{pending=null})
   cached=await pending
   expires=Date.now()+3600000
  }catch{
   if(!cached)return res.status(503).json({error:'ANP indisponível'})
   return res.json({...cached,offline:true})
  }
 }
 res.setHeader('Cache-Control','public, s-maxage=21600, stale-while-revalidate=3600')
 return res.json(cached)
}
