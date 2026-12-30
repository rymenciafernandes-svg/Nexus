const clean=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const code=s=>clean(s).replace(/[^a-z0-9]/g,'')
const ean=s=>/^(?:\d{8}|\d{12,14})$/.test(s)&&!/^0+$/.test(s)?String(s):''
export function bonus(p,note){
 if(['5910','6910'].includes(code(p.cfop)))return 'CFOP '+p.cfop
 if(/\bbonific|\bboni[f]?\b|\breposicao de troca/.test(clean([p.name,p.detail,note.nature].join(' '))))return 'Descrição da operação'
 if(p.cost===0||p.discount>=p.lineTotal&&p.lineTotal>0)return 'Sem cobrança aparente'
 return ''
}
export function match(p,x,product){
 const codes=[ean(p.ean),ean(p.tribEan)].filter(Boolean)
 if(ean(x.barcode)&&codes.length)return codes.includes(ean(x.barcode))?'Código de barras':''
 if(code(x.code)&&product&&code(x.code)===code(product.code))return 'Produto vinculado'
 if(code(x.product)&&code(x.product)===code(p.name))return 'Nome do produto'
 if(code(x.code)&&code(x.code)===code(p.code))return 'Código informado'
 return ''
}
export function units(p){
 if(!p.received||Number(p.received)!==p.q)return null
 const factor=Number(p.factor)
 if(factor>0)return Math.round(p.q*factor*100000)/100000
 return ['un','und','unid','unidade','pc','pcs','kg','l','lt','litro'].includes(code(p.unit))?p.q:null
}