import {unzipSync,strFromU8} from 'fflate'
export const source='https://www.gov.br/anp/pt-br/assuntos/precos-e-defesa-da-concorrencia/precos/levantamento-de-precos-de-combustiveis-ultimas-semanas-pesquisadas/'
const states='AC Acre|AL Alagoas|AP Amapa|AM Amazonas|BA Bahia|CE Ceara|DF Distrito Federal|ES Espirito Santo|GO Goias|MA Maranhao|MT Mato Grosso|MS Mato Grosso do Sul|MG Minas Gerais|PA Para|PB Paraiba|PR Parana|PE Pernambuco|PI Piaui|RJ Rio de Janeiro|RN Rio Grande do Norte|RS Rio Grande do Sul|RO Rondonia|RR Roraima|SC Santa Catarina|SP Sao Paulo|SE Sergipe|TO Tocantins'
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase().replace(/\s+/g,' ')
const uf=Object.fromEntries(states.split('|').flatMap(s=>[[s.slice(0,2),s.slice(0,2)],[norm(s.slice(3)),s.slice(0,2)]]))
const number=s=>Number(String(s).replace(',','.'))
function plain(s){return s.replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&apos;/g,"'").trim()}
export function parse(bytes,debug=false,stations=false){
 const parts=unzipSync(bytes,{filter:f=>/^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/.test(f.name)&&f.originalSize<(stations?95000000:30000000)})
 const strings=Array.from(strFromU8(parts['xl/sharedStrings.xml']||new Uint8Array()).matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g),m=>plain(m[1]))
 const items=[]
 for(const file of Object.keys(parts).filter(f=>f.includes('worksheets'))){
 let columns,printed=0
 for(const row of strFromU8(parts[file]).matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)){
 const cells={}
 for(const [,attrs,body] of row[1].matchAll(/<c\b([^>]*?)(?<!\/)>([\s\S]*?)<\/c>/g)){
 const key=attrs.match(/\br="([A-Z]+)/)?.[1],v=body.match(/<v>([^<]*)<\/v>/)?.[1]??plain(body)
 cells[key]=/\bt="s"/.test(attrs)?strings[+v]:v
 }
 if(debug&&printed++<10)console.log(file,JSON.stringify(cells).slice(0,440))
 const find=re=>Object.keys(cells).find(k=>re.test(norm(cells[k])))
 if(find(/^MUNICIPIO/)&&find(/PRODUTO/)){
 if(stations){
 columns=[find(/^(ESTADO|UF)\b/),find(/^MUNICIPIO/),find(/PRODUTO/),find(/PRECO.*VENDA|VALOR.*VENDA|PRECO.*REVENDA/),find(/BANDEIRA/),find(/RAZAO|^REVENDA$/),find(/ENDERECO|LOGRADOURO/),find(/DATA.*COLETA/),find(/FANTASIA/),find(/^NUMERO$/)]
 continue
 }
 columns=[find(/^(ESTADO|UF)\b/),find(/^MUNICIPIO/),find(/PRODUTO/),find(/PRECO MEDIO.*REVENDA|PRECO MEDIO.*VENDA|PRECO MEDIO/),find(/POSTOS|REVENDEDORES/),find(/PRECO MINIMO/),find(/PRECO MAXIMO/)]
 continue
 }
 if(!columns)continue
 const [state,city,product,avg,count,min,max]=columns.map(k=>cells[k])
 const price=number(avg)
 if(!uf[norm(state)]||!city||!product||/GLP|P13/.test(norm(product))||!(price>0&&price<100))continue
 if(stations){
 const [, , , ,flag,legal,street,day,name,no]=columns.map(k=>cells[k])
 const station=name||legal,address=[street,no].filter(Boolean).join(", ")
 if(!station||!/^GASOLINA/.test(norm(product)))continue
 const date=Number(day)>40000&&Number(day)<80000?new Date((Number(day)-25569)*86400000).toISOString().slice(0,10):String(day||'').split('/').reverse().join('-')
 items.push({uf:uf[norm(state)],city,product:norm(product),price,flag:norm(flag)||'SEM INFORMAÇÃO',station,address:address||'',date})
 continue
 }
 items.push({uf:uf[norm(state)],city,product:norm(product),price,count:number(count)||0,min:number(min)||null,max:number(max)||null})
 }
 }
 return items
}
async function get(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(13000)})
 if(!r.ok)throw Error('ANP HTTP '+r.status)
 return r
}
export async function collect(debug=false){
 const html=await (await get(source)).text()
 const files=[...html.matchAll(/https:\/\/www\.gov\.br\/anp\/[\w./-]+\/resumo_semanal_lpc_(\d{4}-\d\d-\d\d)_(\d{4}-\d\d-\d\d)\.xlsx/gi)]
 if(!files.length)throw Error('Planilha ANP não encontrada')
 const [url,start,end]=files.sort((a,b)=>b[2].localeCompare(a[2]))[0]
 const raw=parse(new Uint8Array(await (await get(url)).arrayBuffer()),debug)
 const items=[...new Map(raw.map(r=>[r.uf+"|"+r.city+"|"+r.product,r])).values()]
 const ufs=new Set(items.map(x=>x.uf))
 console.log('ANP cobertura',start,end,items.length,ufs.size,[...new Set(items.map(x=>x.product))].join(','))
 if(ufs.size<20||items.length<300)throw Error('Cobertura insuficiente')
 return {url,start,end,items}
}
export async function collectStations(debug=false){
 const page=await (await get(source)).text()
 const files=[...page.matchAll(/https:\/\/www\.gov\.br\/anp\/[\w./-]+\/revendas_lpc_(\d{4}_\d\d_\d\d)-(\d{4}_\d\d_\d\d)\.xlsx/gi)]
 if(!files.length)throw Error('Planilha de revendas não localizada')
 const [url,a,b]=files.sort((a,b)=>b[2].localeCompare(a[2]))[0]
 const items=parse(new Uint8Array(await (await get(url)).arrayBuffer()),debug,true)
 const states=new Set(items.map(i=>i.uf))
 console.log('Revendas ANP',items.length,states.size,[...new Set(items.map(i=>i.product))].join(','),[...new Set(items.map(i=>i.flag))].filter(f=>/BR DISTR|VIBRA|RAIZEN|IPIRANGA|PETROBRAS|SHELL/.test(f)).join(','))
 if(!items.length)throw Error('Sem registros válidos')
 return {url,start:a.replaceAll('_','-'),end:b.replaceAll('_','-'),items}
}
