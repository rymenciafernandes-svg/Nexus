import {collect} from '../src/lib/anp.mjs'
import fs from 'node:fs'
try{const data=await collect();fs.writeFileSync('public/anp-latest.json',JSON.stringify(data))}catch(err){console.warn('ANP indisponível',err.message,err.cause?.message)}
import {collectBrands} from '../src/lib/brandFuels.mjs'
try{
 const data=await collectBrands()
 console.log('HYDRA marcas',JSON.stringify(data.items.reduce((a,x)=>({...a,[x.brand]:(a[x.brand]||0)+1}),{})))
 fs.writeFileSync('public/brand-latest.json',JSON.stringify(data))
}catch(e){console.warn('HYDRA marcas indisponíveis',e.message,e.cause?.message)}
import {collectStations} from '../src/lib/anp.mjs'
try{
 const data=await collectStations(true)
 fs.writeFileSync('public/stations-latest.json',JSON.stringify(data))
}catch(e){console.warn('Revendas ANP indisponíveis',e.message)}
