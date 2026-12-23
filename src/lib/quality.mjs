export const fuels=['OLEO DIESEL BS500','GASOLINA COMUM','GASOLINA PREMIUM','OLEO DIESEL BS10','ETANOL']
export const fields=['Volume recebido (litro)','Data de Coleta','Distribuidor','CNPJ distribuidor','Transportador','CNPJ do Transportador','Nota Fiscal do Produto','Placa do caminhão/Reboque','Nome Motorista','RG Motorista','Nome do Analista','aspecto','cor','dens.relativa obs./°C','massa específica a 20°C','teor de álcool na gasolina','teor alcoólico no AEHC']
export const station=['Razão Social do Posto Revendedor','CNPJ do Posto Revendedor','Endereço do Posto Revendedor']
export const defaults=Array(14).fill('')
export const applies=(p,i)=>i===15?[1,2].includes(p):i===16?p===4:true
export const fixed=[2,3,4,5,7,8,9,10]
export function sheets(rows,limit=6){
 limit=Math.min(6,limit)
 const pages=[]
 for(const row of rows){
 if(row.p<0)continue
 let page=pages.find(a=>a.date===row.v[1]&&a.cols[row.p].length<limit)
 if(!page){page={date:row.v[1],cols:fuels.map(()=>[])};pages.push(page)}
 page.cols[row.p].push(row)
 }
 return pages
}
function visualValue(p,i){
 return i===11?'LII':i===12?modelColors[p]:''
}
export function cell(col,p,i,config){
 if(!applies(p,i))return 'não aplica'
 const standard=visualValue(p,i)
 if(!col.length)return fixed.includes(i)?config[i+3]:standard
 const vals=col.map(r=>String(r.v[i]||'').trim()||standard)
 if(vals.every(v=>!v))return ''
 if((fixed.includes(i)||i===1||[14,15,16].includes(i))&&vals.every(v=>v===vals[0]))return vals[0]

 if(i===11||i===12){
 const unique=new Set(vals.map(v=>v.toUpperCase()))
 if(unique.size===1)return vals[0].toUpperCase()
 }
 return vals.map(v=>v||'…').join(' – ')
}
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function printForm({rows,config,limit}){
 const pages=sheets(rows,limit)
 // A blank form has no receipts, including in the first column.
 if(!pages.length)pages.push({cols:fuels.map(()=>[])})
 const legend=(title,lines)=>'<div><b>'+title+'</b>'+lines.map(l=>'<div>'+l+'</div>').join('')+'</div>'
 return '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Registro das Análises de Qualidade</title><style>@page{size:A4 landscape;margin:0}*{box-sizing:border-box}body{margin:0;font:10pt Arial,sans-serif;color:#111;text-align:center;background:#ddd}section{background:white;padding:14mm 13mm 0;width:297mm;height:209mm;break-after:page}section:last-child{break-after:auto}h1,h2,h3{margin:0;line-height:7mm}h1{font:bold italic 16pt Arial;margin-bottom:1mm}h2{font-size:15pt}h3{font-size:11pt}table{border-collapse:collapse;table-layout:fixed;width:100%}td,th{border:.25mm solid #222;height:5.3mm;padding:0 .7mm;overflow-wrap:anywhere}th{font-size:10pt;height:6mm}td:first-child,th:first-child{width:14%}td:first-child{font-weight:400;font-size:9pt}td{font-weight:600;font-size:9pt}tr.plate td{height:9mm}header{border:solid .25mm;border-bottom:none;text-align:left;font-size:11pt;font-weight:bold}header div{border-bottom:.25mm solid;padding:.45mm 1mm}table.analysis td{font-weight:400}table.analysis td:first-child{text-align:left;font-style:italic}aside{display:flex;justify-content:space-between;padding:1mm 25mm 0 3mm;text-align:left;line-height:5.2mm;font-size:9pt}aside b{display:block;border-bottom:.25mm solid;text-align:center}footer{margin:6mm auto 0;width:125mm;border-top:.25mm solid;line-height:6mm;font-size:10pt}@media print{body{background:white}}</style><body>'+pages.map(({cols})=>{
 const line=(label,i)=>'<tr class="'+(i===7?'plate':'')+'"><td>'+label+'</td>'+cols.map((col,p)=>{
 const t=cell(col,p,i,config)
 if(col.length>3&&[0,6,14,15,16].includes(i)&&t.split(' – ').length===col.length){
 const parts=t.split(' – ')
 return '<td style="font-size:7pt">'+esc(parts.slice(0,3).join(' – '))+' –<br>'+esc(parts.slice(3).join(' – '))+'</td>'
 }
 return '<td style="font-size:'+(t.length>22?7:t.length>18?8:9)+'pt">'+esc(t)+'</td>'
 }).join('')+'</tr>'
 return '<section><h1>Registro das Análises de Qualidade</h1><header>'+station.map((l,i)=>'<div>'+l+': '+esc(config[i])+'</div>').join('')+'</header><h2>Dados de Recebimento</h2><table><tr><th>Produto</th>'+fuels.map(f=>'<th>'+f+'</th>').join('')+'</tr>'+fields.slice(0,11).map(line).join('')+'</table><h3>Resultado da Análise</h3><table class="analysis">'+fields.slice(11).map((l,i)=>line(l,i+11)).join('')+'</table><aside><span>*Obs:</span>'+legend('GASOLINA E DIESEL',['( LII ) = Límpido e isento de impurezas','( LI ) = Límpido e com impurezas','( TII ) = Turvo e isento de impurezas','( TI ) = Turvo e com impurezas'])+legend('ETANOL',['( LIMS ) = Límpido e isento de matéria em suspensão','( LMS ) = Límpido e com matéria em suspensão','( TIMS ) = Turvo com material em suspensão','( TSMS ) = Turvo sem material em suspensão'])+'</aside><footer>'+esc(config[0].split(' . ')[0].toUpperCase())+'<br>Assinatura do responsável pelo preenchimento</footer></section>'
 }).join('')+'</body></html>'
}
export const modelColors=['VERMELHO','AMARELADA','AMARELADA','AMARELO','INCOLOR']
// Apply only at the form boundary. OCR must still report what was actually read.
export function withVisualDefaults(row){
 const {p,v}=row
 if(!modelColors[p])return row
 const values=[...v],fromModel=[...(row.fromModel||[])]
 for(const k of [11,12]){
 if(String(values[k]||'').trim())continue
 values[k]=visualValue(p,k)
 if(!fromModel.includes(k))fromModel.push(k)
 }
 return {...row,v:values,fromModel}
}
export function changeFuel(row,p){
 const v=row.v.map((value,k)=>[11,12,14,15,16].includes(k)?'':value)
 return withVisualDefaults({...row,p,v,fromModel:[]})
}
export function visualDifferences({p,v}){
 if(!modelColors[p])return []
 return [11,12].filter(k=>v[k]?.trim()&&v[k].trim().toUpperCase()!==(visualValue(p,k)))
}
function emission(text){
 const m=text.match(/DAT[AU]\s+(?:DE\s+)?[EC]MI[S5]{1,2}[AIOHD]{1,2}O?\s*[:;.-]?\s*(\d\d)[.,\/\s-]+(\d\d)[.,\/\s-]+(20\d\d)\b/)
 if(!m)return ''
 const [,d,month,y]=m
 return new Date(Date.UTC(+y,+month-1,+d)).toISOString().slice(0,10)===y+'-'+month+'-'+d?d+'/'+month+'/'+y:''
}
// Printed Vibra codes verified against the product lines on the supplied scans.
const vibraCodes=new Map([['01009299',0],['01000078',1],['01011674',3],['01000209',4]])
function printedFuel(text){
 const codes=new Set()
 for(const match of text.matchAll(/\bC[O0]D(?:IGO)?[. :]*PRODUTO\b[^\n]{0,48}\n?[^\d\n]{0,12}(01[. ]?\d{3}[. ]?\d{3})\b/g)){
 const index=vibraCodes.get(match[1].replace(/\D/g,''))
 if(index!==undefined)codes.add(index)
 }
 return codes.size>1?-2:codes.size?[...codes][0]:-1
}
function vibra(text){
 // Only read N and Q together on the tank line. Never scan the footer for invoice numbers.
 const header=text.split(/(?:COD\.?\s*PRODUTO|NOME\s+(?:DO\s+)?PRODUTO|INFORMAC.{1,3} SOBRE|GASOLINA|DIESEL|ETANOL|AMOSTRA|CARACTERISTICA|RESULTADO|DECISAO|OBS|QUA0|DATA DE EMIS)/)[0].slice(0,650)
 const pair=header.match(/\bN[ \t°º.:=-]*(\d{4,9})[ \t,;|–—-]{0,14}Q[ \t°º.:=-]*(\d{1,3}\.\d{3}|\d{3,6})(?!\d|[.,]\d)/)
 const nf=pair?.[1]||''
 const volume=pair?.[2]||''
 text=text.replace(/\bG[A4]S[O0]L\s*[I1]N[A4]\s*(?:C\s*)?C[O0]M[UÜ]M[C]?\b/g,'GASOLINA COMUM')
 .replace(/\bGASOLINA\s*(?:C\s*)?PREMIUMC?\b/g,'GASOLINA PREMIUM')
 .replace(/\bAMAR[CE][ILT]ADA\b/g,'AMARELADA')
 .replace(/HOMOGE?T?N[EC]O,?\s+LIMPID[OE]\s+[EC¢«]\s+ISENTO DE (?:IM|UN)PUREZAS/g,'HOMOGENEO LIMPIDO E ISENTO DE IMPUREZAS')
 const collected=emission(text.replace(/(EMISSAO[: ]+)\|(?=\d[. /-])/g,(_,label)=>label+'1'))
 // Notices after the table mention other fuels, colors and dates.
 text=text.split(/\b(?:OBS\d*\b|DECISAO DE UTILIZACAO)/)[0]
 .replace(/\bAMUNRELO\b/g,'AMARELO')
 .replace(/DIESEL\s*B\s*[S8]\s*5[0O][0O]\b/g,'DIESEL BS500')
 .replace(/DIESEL\s*B?\s*S\s*[1ILT][0O]\b/g,'DIESEL BS10')
 const products=text.match(/(?:OLEO\s*)?DIESEL\s*(?:B\s*)?S\s*(?:500|10)\b|GASOLINA\s+(?:C\s+)?(?:COMUM|PREMIUM)|\bETANOL\b(?!\s+(?:NA|EM|ANIDRO))/g)||[]
 const product=products[0]||''
 const named=/500/.test(product)?0:/COMUM/.test(product)?1:/PREMIUM/.test(product)?2:/DIESEL/.test(product)?3:/ETANOL/.test(product)?4:-1
 const code=printedFuel(text)
 const p=code===-2||(named>=0&&code>=0&&code!==named)?-1:named>=0?named:code
 if(new Set(products.map(v=>v.replace(/^(OLEO\s*)|\s/g,'').replace('DIESELBS','DIESELS'))).size>1)throw Error('Vários produtos')
 // The photo reader isolates the result. For plain PDF text require BOTH
 // limit cells (including dash placeholders) before the measured value.
 const measured=text.match(/MASSA\s+ESPECIFICA\s+RESULTADO\s+(\d{3}[.,]\d+)\b/)?.[1]
 const printed=text.match(/MASSA\s+ESPECIFICA\s*A?\s*20(?:\s*\/\s*4)?\s*[°º]?\s*[C€]?\s*(?:KG\s*\/\s*M[3³])?\s*(?:\d{3}[.,]\d+|[-–—])\s+(?:\d{3}[.,]\d+|[-–—])\s+(\d{3}[.,]\d+)\b/)?.[1]
 const afterPfe=/GASOLINA/.test(product)&&text.match(/\bP\s*F\s*E\b[^\n]{0,70}\n[^\n]{0,65}?\b715[.,]?0\s*[-–—]+\s*(\d{3})[.,]?(\d)\b(?![.,]\d)/)
 const result=(measured||printed||(afterPfe?afterPfe[1]+','+afterPfe[2]:'')).replace('.',',')
 const aspectCode=text.match(/ASPECTO(?:\s+VISUAL)?\s*[:=-]?\s*(LII|LI|TII|TI|LIMS|LMS|TIMS|TCMS|TSMS)\b/)?.[1]
 const clear=/(?:RESULTADO VISUAL[^\n]{0,25}|HOMOG\w*[.,]*\s+|ASPECTO\s+VISUAL[\s.–—-]+|[-–—]\s+[-–—]\s+)LIMPIDO[ ,]+(?:[E¢«]\s+)?ISENTO DE (?:[IU]MPURE|MATERIAL P)/.test(text)
 const aspect=aspectCode||(clear?'LII':'')
 const color=text.match(/\b(?:COR(?:\s+VISUAL)?|RESULTADO VISUAL)[\s.:&–—-]+(AMARELAD[AO]|INCOLOR|VERMELH[AO]|AMAREL[AO]|VERDE|AZUL|ALARANJAD[AO]|ROSAD[AO]|CASTANH[AO])\b/)?.[1]||''
 const alcohol=text.match(/ALCOOL ETILICO ANIDRO\s+(?:RESULTADO\s+|[^\d]{0,20}\d{1,2}[.,]\d+\s+\d{1,2}[.,]\d+\s+)(\d{1,2}[.,]\d+)/)?.[1]||''
 const ethanol=text.match(/TEOR ALCOOLICO\s+(?:RESULTADO\s+|(?:GRAU\s+)?INPM\s+\d{2}[.,]\d+\s+\d{2}[.,]\d+\s+)(\d{2}[.,]\d+)/)?.[1]
 const v={0:volume,1:collected,6:nf,11:aspect,12:color,14:result,15:[1,2].includes(p)?alcohol.replace('.',','):''}
 if(p===4&&ethanol)v[16]=ethanol.replace('.',',')
 return [{p,vibra:true,v}]
}
export function extract(raw){
 const text=raw.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase()
 if(/\bVIBRA\b|BOLETIM DE CONFORMIDADE[\s\S]*DATA DE EMISSAO/.test(text))return vibra(text)
 const refs=[...text.matchAll(/(?:NOTA FISCAL(?: DO PRODUTO)?|\bNF(?:-?E)?)\s*(?:N[º°O.]*)?\s*[:.-]?\s*([\d.]+)/g)]
 if(new Set(refs.map(r=>r[1])).size>1)throw Error('Mais de uma NF na página')
 const data=text.match(/DATA (?:DE |DA )?COLETA\s*[:.-]?\s*(\d{2}\/\d{2}\/\d{4})/)?.[1]||''
 const nf=text.match(/(?:NOTA FISCAL(?: DO PRODUTO)?|\bNF(?:-?E)?)\s*(?:N[º°O.]*)?\s*[:.-]?\s*([\d.]+)/)?.[1]||''
 const matches=[...text.matchAll(/(?:OLEO\s+)?DIESEL\s*(?:B\s*)?S\s*(500|10)\b|GASOLINA\s+(?:C\s+)?(COMUM|PREMIUM)|\bETANOL\b(?!\s+(?:NA|EM|ANIDRO))/g)]
 return matches.map((m,i)=>{
 const block=text.slice(m.index,matches[i+1]?.index)
 const v={1:data,6:nf,0:block.match(/(?:VOLUME(?: RECEBIDO)?(?:\s*\(LITROS?\))?|QUANTIDADE)\s*[:=-]?\s*([\d.,]+)/)?.[1]||'',14:block.match(/MASSA ESPECIFICA\s*(?:A\s*)?20\s*[°º]?\s*C(?:\s*\(?KG\/M[3³]\)?)?\s*[:=-]?\s*(\d{3}(?:[.,]\d+)?)(?!\d)/)?.[1]||''}
 const aspect=block.match(/\bASPECTO\s*[:=-]?\s*(LII|LI|TII|TI|LIMS|LMS|TIMS|TCMS|TSMS|LIMPIDO\s+E\s+ISENTO\s+DE\s+IMPUREZAS)\b/)?.[1]
 v[11]=aspect?.startsWith('LIMPIDO')?'LII':aspect||''
 v[12]=block.match(/\bCOR\s*[:=-]?\s*(INCOLOR|VERMELH[AO]|AMARELAD[AO]|AMAREL[AO]|ALARANJAD[AO]|AZUL|VERDE|ROSAD[AO]|CASTANH[AO])\b/)?.[1]||''
 return {p:m[1]?m[1]==='500'?0:3:m[2]?m[2]==='COMUM'?1:2:4,v}
 })
}

// Suggestions are scoped to the current image. Blank or conflicting
// readings must never replace an entry the operator already reviewed.
export function withHandwriting(item,ink){
 if(!item.vibra||!ink)return item
 const v={...item.v},suggested=[]
 const q=String(ink.q||''),nf=String(ink.nf||'')
 for(const [key,value] of [[6,/^[1-9]\d{3,8}$/.test(nf)?nf:''],[0,/^[1-9]\d{2,4}$/.test(q)?q:'']]){
 if(!value)continue
 const printed=String(v[key]||'').replace(/\./g,'')
 if(printed&&printed!==value){v[key]='';continue}
 v[key]=key===0?Number(value).toLocaleString('pt-BR'):value
 suggested.push(key)
 }
 return {...item,v,suggested}
}

// Each field needs two matching reads. Never use the other field to break a tie.
export function reviewNumbers(row,reads){
 const v=[...row.v],suggested=[]
 for(const [i,key,pattern] of [[6,'nf',/^[1-9]\d{3,8}$/],[0,'q',/^[1-9]\d{2,4}$/]]){
 const votes=reads.map(r=>String(r?.[key]||'')).filter(x=>pattern.test(x))
 const value=votes.find(x=>votes.filter(y=>y===x).length>=2&&votes.filter(y=>y===x).length>votes.length/2)
 v[i]=value?(i===0?Number(value).toLocaleString('pt-BR'):value):''
 if(value)suggested.push(i)
 }
 return {...row,v,suggested}
}
