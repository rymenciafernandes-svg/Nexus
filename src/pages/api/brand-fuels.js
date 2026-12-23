import {collectBrands} from '../../lib/brandFuels.mjs'
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).end()
 try{
  const data=await collectBrands()
  res.setHeader('Cache-Control','public, s-maxage=1800, stale-while-revalidate=1800')
  res.json(data)
 }catch{res.status(503).json({error:'Consulta indisponível'})}
}
