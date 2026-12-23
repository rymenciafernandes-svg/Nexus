import {collect} from '../src/lib/anp.mjs'
import fs from 'node:fs'
try{const data=await collect();fs.writeFileSync('public/anp-latest.json',JSON.stringify(data))}catch(err){console.warn('ANP indisponível',err.message,err.cause?.message)}
