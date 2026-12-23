import {useState} from 'react'
import states from './brazilStates'
import {regions,median,shade} from './market'
import {brl,percent} from './commerce'

const colors={'Norte':'#f4d982','Nordeste':'#a8da99','Centro-Oeste':'#b8afe8','Sudeste':'#faa68e','Sul':'#81c7e9'}
const regionOf=id=>Object.keys(regions).find(k=>regions[k].split(' ').includes(id))
const labels={DF:[429,316],SE:[612,260],AL:[626,232],PB:[630,195],RN:[630,161],ES:[558,388],RJ:[531,445],PE:[546,208]}
export default function BrazilMap({filter,product,rows,national=rows,onArea}){
 const [hover,focus]=useState('')
 const [heat,setHeat]=useState(true)
 const money=x=>product?.branded?'R$ '+Number(x).toFixed(3).replace('.',','):brl(x)
 const paint=id=>heat?shade(national,id,+product?.price):colors[regionOf(id)]
 const active=hover||filter.uf
 const label=states.find(s=>s.id===active)?.name||filter.region||'Brasil'
 const sample=hover&&hover!==filter.uf?national.filter(q=>q.uf===hover):active?rows.filter(q=>q.uf===active):rows
 const price=median(sample.map(q=>Number(q.price)))
 const choose=id=>onArea(id===filter.uf?'':id,id===filter.uf?'':regionOf(id))
 const marked=new Set(national.map(q=>q.uf))
 const cityPrices=[...new Set(sample.map(r=>r.city+' / '+r.uf))].map(city=>{
  const local=sample.filter(r=>r.city+' / '+r.uf===city)
  return {city,value:median(local.map(r=>+r.price)),count:local.length}
 }).sort((a,b)=>a.value-b.value)
 return <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(240px,1fr)]">
 <div className="rounded-2xl bg-[var(--nx-field)] p-3 border border-[var(--nx-line)]">
 <div className="flex flex-wrap gap-2 items-center justify-between"><strong>Brasil · {marked.size} de 27 UFs com preços</strong><button className="secondary" onClick={()=>{focus('');onArea('','')}}>Ver Brasil</button></div>
 <div className="flex flex-wrap gap-2 my-2">{['Preço','Região'].map((v,i)=><button key={v} aria-pressed={heat===!i} className={heat===!i?'primary':'secondary'} onClick={()=>setHeat(!i)}>{v}</button>)}</div>
 {heat&&<div className="flex flex-wrap gap-3 text-xs">{[['#81dab5','Abaixo'],['#f4d982','Igual'],['#faa68e','Acima'],['#bdc7cb','Sem comparação']].map(([c,v])=><span key={v}><span style={{color:c}}>■</span> {v}</span>)} · Mediana da UF em relação {product?.branded?'à mediana das cotações visíveis no mapa':product?.fuel?'à mediana nacional dos municípios':'ao HYDRA'}</div>}
 <svg viewBox="-10 -10 680 660" role="group" aria-label="Filtrar preços por unidade da federação" className="w-full mx-auto" style={{maxHeight:520}} onMouseLeave={()=>focus('')}>
 {states.map(({id,d,name})=>{
  const region=regionOf(id),selected=id===filter.uf
  return <path key={id} d={d} fill={paint(id)} stroke="#132c28" strokeWidth={1.4} opacity={active===id?1:((filter.uf&&!selected)||(filter.region&&region!==filter.region))?0.37:1}
   role="button" tabIndex={0} aria-label={name+(marked.has(id)?' com cotação':' sem cotação')} aria-pressed={selected}
   className="cursor-pointer" onMouseEnter={()=>focus(id)} onMouseLeave={()=>focus('')} onFocus={()=>focus(id)} onBlur={()=>focus('')}
   onClick={()=>{choose(id);focus('')}} onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose(id)}}}><title>{name+' · '+region}</title></path>
 })}
 {states.filter(s=>[active,filter.uf].includes(s.id)).map(s=><path key={s.id} d={s.d} pointerEvents="none" stroke="var(--nx-ink)" strokeWidth="3" fill="none"/>)}
 {states.map(({id,x,y})=>{
  const [a,b]=labels[id]||[x,y],outside=labels[id]&&id!=='PE'
  return <g key={id} className="cursor-pointer" aria-hidden="true" onClick={()=>{choose(id);focus('')}} onMouseEnter={()=>focus(id)} onMouseLeave={()=>focus('')}>
   {outside&&<><path d={`M${x} ${y}L${a} ${b}`} stroke="var(--nx-ink)" strokeWidth="1.4"/><rect x={a-17} y={b-11} width="34" height="22" rx="7" fill={paint(id)}/></>}
   <circle cx={a} cy={b} r={16} fill="#fff" fillOpacity="0" pointerEvents="all"/>
   <text x={a} y={b+5} fontSize="15" fontWeight="800" fill="#10221e" textAnchor="middle">{id}</text>
   {marked.has(id)&&<circle cx={a+15} cy={b-10} r="6" fill="#10221e" stroke="#fff" strokeWidth="2"/>}
  </g>
 })}
 </svg>
 <div className="flex flex-wrap justify-center gap-2">{Object.entries(colors).map(([region,color])=><button key={region} aria-pressed={filter.region===region} className="px-2 py-1 text-sm rounded-lg border" style={{borderColor:filter.region===region?color:'transparent'}} onClick={()=>onArea('',region===filter.region?'':region)}><span style={{color}}>■</span> {region}</button>)}</div>
 <p className="small text-center mt-2">◉ Com cotação · Selecione um estado ou uma região</p>
 </div>
 <aside className="min-w-0 space-y-3 py-2">
 <p className="small">{product?.name||'Escolha um produto'}</p>
 <h3 className="text-xl font-bold">{label}</h3>
 {price!==null?<><div className="rounded-xl p-4 bg-[var(--nx-field)]"><p className="small">Mediana · {sample.length} {product?.fuel?'município(s)':'cotação(ões)'}</p><strong className="text-3xl">{money(price)}</strong>
 <p className="mt-2">{product?.branded?'Referência do mapa':product?.fuel?'Mediana nacional':'HYDRA'} {+product?.price>0?money(product.price)+' · '+percent(((product?.fuel||product?.branded)?price/product.price-1:product.price/price-1)*100):'sem preço'}</p></div>
 {sample.length<3&&<p className="small">Amostra pequena. Confira as fontes abaixo.</p>}<p className="font-semibold">{product?.fuel?'Preço médio por município':'Mediana por município'}</p>
 <div className="max-h-64 overflow-auto space-y-3">{cityPrices.map(r=><div key={r.city}><div className="flex justify-between gap-2 text-sm"><span>{r.city} ({r.count})</span><strong>{money(r.value)}</strong></div><div className="h-1.5 rounded-full mt-1 bg-[var(--nx-field)]"><div className="rounded-full h-full bg-[var(--nx-shine)]" style={{width:r.value/cityPrices[cityPrices.length-1].value*100+'%'}}/></div></div>)}</div>
 </>:<p>Sem cotação neste recorte. Tente outro local, produto ou período.</p>}
 <p className="small">A seleção atualiza os filtros e a tabela. {heat?'As cores usam a mediana da UF inteira no período e canal escolhidos.':'As cores representam regiões.'}</p>
 <p className="small">Mapa adaptado de <a className="underline" href="https://mapsvg.com/maps/brazil">MapSVG</a> e <a className="underline" href="https://github.com/VictorCazanave/svg-maps/tree/master/packages/brazil">Victor Cazanave</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p>
 </aside></div>
}
