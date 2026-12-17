import React, {useEffect,useMemo,useRef,useState} from 'react';
import {Plus, Play, Pause, RefreshCw, Save, Trash2, Copy, Workflow, ZoomIn, ZoomOut, Maximize2, Link2, X, Lock, ChevronRight, Download} from 'lucide-react';
import {NODE_TYPES, QUESTIONS, INTERVALS, ZONES, scheduleLabel, NODE_WIDTH, NODE_HEIGHT, BOARD_WIDTH, BOARD_HEIGHT, clamp, makeNode, template, orderedNodes, connectEdge, edgePath, validateDraft, questionFromText, isV3Draft} from './studioGraph';
import {readLocal,writeLocal} from './planning';
import {analyzeProducts,brl,percent} from './commerce';
import {Intro, Note, Empty, inputClass, panel} from './shared';

const btn='inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold border border-neutral-700 bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 disabled:cursor-not-allowed';
const primary='inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold bg-amber-500 text-black hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed';
const date=v=>v?new Date(v).toLocaleString('pt-BR'):'—';
const number=v=>v===null||v===undefined?'—':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:2});
const money=v=>v===null||v===undefined?'—':brl(v);
function Field({label,children}){return <label className="block text-xs text-gray-400 min-w-0">{label}{children}</label>}
function TextField({label,value,onChange,type='text',...props}){return <Field label={label}><input {...props} type={type} value={value} onChange={e=>onChange(e.target.value)} className={`${inputClass} mt-1`}/></Field>}
function Select({label,value,onChange,options,disabled}){return <Field label={label}><select disabled={disabled} value={value} onChange={e=>onChange(e.target.value)} className={`${inputClass} mt-1`}>{Object.entries(options).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Field>}
function Button({children,...props}){return <button type="button" className={btn} {...props}>{children}</button>}
function Canvas({graph,selected,setSelected,updateGraph,disabled,connecting,setConnecting,onError}) {
  const [zoom,setZoom]=useState(1);const viewport=useRef(null);const drag=useRef(null);const pan=useRef(null);
  const nodes=graph.nodes;
  const byId=useMemo(()=>new Map(nodes.map(n=>[n.id,n])),[nodes]);
  const changeZoom=n=>setZoom(clamp(n,0.4,1.5));
  const start=(e,n)=>{if(e.button!==0)return;e.stopPropagation();setSelected(n.id);if(disabled)return;drag.current={id:n.id,px:e.clientX,py:e.clientY,x:n.x,y:n.y};e.currentTarget.setPointerCapture(e.pointerId);};
  const move=e=>{const d=drag.current;if(!d)return;const x=clamp(Math.round(d.x+(e.clientX-d.px)/zoom),0,2000),y=clamp(Math.round(d.y+(e.clientY-d.py)/zoom),0,1400);updateGraph(g=>({...g,nodes:g.nodes.map(n=>n.id===d.id?{...n,x,y}:n)}));};
  const end=()=>{drag.current=null;};
  const beginPan=e=>{if(e.target!==e.currentTarget||e.button!==0)return;const v=viewport.current;pan.current={x:e.clientX,y:e.clientY,left:v.scrollLeft,top:v.scrollTop};e.currentTarget.setPointerCapture(e.pointerId);};
  const movePan=e=>{const p=pan.current;if(!p)return;viewport.current.scrollLeft=p.left-(e.clientX-p.x);viewport.current.scrollTop=p.top-(e.clientY-p.y);};
  const link=(target)=>{if(disabled||!connecting)return;try{const next=connectEdge(graph,connecting.source,target,connecting.port);updateGraph(()=>next);setConnecting(null);onError('');}catch(e){onError(e.message);}};
  const reorganize=()=>{if(disabled)return;let order;try{order=orderedNodes(graph)}catch{order=nodes;}const pos=new Map(order.map((n,i)=>[n.id, i===0?[30,35]:i===1?[245,35]:i===2?[140,225]:[30+((i-3)%3)*215,410+Math.floor((i-3)/3)*170]]));updateGraph(g=>({...g,nodes:g.nodes.map(n=>({...n,x:pos.get(n.id)[0],y:pos.get(n.id)[1]}))}));setZoom(1);viewport.current.scrollTo(0,0);};
  return <div className="rounded-xl overflow-hidden border border-neutral-700 bg-[#171717] min-w-0"><div className="flex flex-wrap items-center justify-between gap-2 p-3 border-b border-neutral-700"><p className="text-xs text-gray-300">Fluxo comercial · {nodes.length} bloco(s)</p><div className="flex flex-wrap gap-1 items-center"><button title="Diminuir zoom" aria-label="Diminuir zoom" type="button" className="p-2 rounded-lg hover:bg-neutral-800" onClick={()=>changeZoom(zoom-.1)}><ZoomOut size={16}/></button><span className="text-xs text-gray-400">{Math.round(zoom*100)}%</span><button title="Aumentar zoom" aria-label="Aumentar zoom" type="button" className="p-2 rounded-lg hover:bg-neutral-800" onClick={()=>changeZoom(zoom+.1)}><ZoomIn size={16}/></button><button title="Voltar ao início" aria-label="Voltar ao início do painel" type="button" className="p-2 rounded-lg hover:bg-neutral-800" onClick={()=>{setZoom(1);viewport.current.scrollTo(0,0);}}><Maximize2 size={16}/></button><button disabled={disabled} type="button" className="px-3 py-1.5 rounded-lg text-xs bg-[#39332a] text-amber-400 disabled:opacity-40" onClick={reorganize}>Reorganizar</button></div></div>
    {connecting&&<div className="flex justify-between items-center gap-2 px-3 py-2 bg-amber-500/10 text-amber-400 text-xs">Escolha a entrada (círculo à esquerda) do bloco de destino.<button onClick={()=>setConnecting(null)} className="p-1" aria-label="Cancelar conexão"><X size={15}/></button></div>}
    <div ref={viewport} className="relative overflow-auto h-[430px] sm:h-[510px] overscroll-contain" style={{scrollbarWidth:'thin',scrollbarColor:'#525252 #171717'}}>
      <div style={{width:BOARD_WIDTH*zoom,height:BOARD_HEIGHT*zoom,position:'relative',overflow:'hidden'}}><div className="absolute top-0 left-0 cursor-grab active:cursor-grabbing" style={{width:BOARD_WIDTH,height:BOARD_HEIGHT,transform:`scale(${zoom})`,transformOrigin:'top left',touchAction:'none',backgroundImage:'radial-gradient(#434343 1px, transparent 1px)',backgroundSize:'20px 20px'}} onPointerDown={beginPan} onPointerMove={movePan} onPointerUp={()=>pan.current=null} onPointerCancel={()=>pan.current=null} onLostPointerCapture={()=>pan.current=null}>
        <svg className="absolute inset-0 pointer-events-none" width={BOARD_WIDTH} height={BOARD_HEIGHT} aria-hidden="true"><defs><marker id="studio-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 L7 3.5 L0 7 Z" fill="#d99a16"/></marker></defs>{graph.edges.map(e=>{const a=byId.get(e.source),b=byId.get(e.target);return a&&b?<path key={e.source+'-'+e.target} d={edgePath(a,b,e.port)} stroke={e.port==='yes'?'#34d399':e.port==='no'?'#f87171':'#d99a16'} strokeWidth="2" strokeDasharray="6 4" fill="none" markerEnd="url(#studio-arrow)"/>:null;})}</svg>
        {nodes.map((n,i)=><div key={n.id} style={{position:'absolute',left:n.x,top:n.y,width:NODE_WIDTH,height:NODE_HEIGHT,touchAction:'none'}} className={`rounded-xl border bg-[#252525] select-none shadow-md ${selected===n.id?'border-amber-500 ring-1 ring-amber-500/30':'border-[#555048]'} ${disabled?'cursor-pointer':'cursor-grab active:cursor-grabbing'}`} onPointerDown={e=>start(e,n)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} tabIndex={0} role="button" aria-label={n.title} onFocus={()=>setSelected(n.id)} onKeyDown={e=>{if(e.target!==e.currentTarget)return;const dir={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key];if(dir&&!disabled){e.preventDefault();updateGraph(g=>({...g,nodes:g.nodes.map(x=>x.id===n.id?{...x,x:clamp(x.x+dir[0],0,2000),y:clamp(x.y+dir[1],0,1400)}:x)}));}}}>
          <div className="px-3 py-3 flex flex-col gap-1.5"><p className="text-[10px] tracking-wide font-semibold text-amber-400">{String(i+1).padStart(2,'0')} · {NODE_TYPES[n.type].kicker}</p><p className="text-xs font-bold break-words line-clamp-2">{n.title}</p><p className="text-[10px] text-gray-400">{NODE_TYPES[n.type].description}</p></div>
          <button type="button" disabled={disabled||!connecting} onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();link(n.id);}} style={{left:-7,top:NODE_HEIGHT/2-6}} className="absolute w-3.5 h-3.5 rounded-full bg-neutral-800 border-2 border-amber-500 disabled:opacity-60" aria-label={`Conectar entrada de ${n.title}`} title="Entrada"/>
          {(n.type==='decision'?['yes','no']:['next']).map(port=><button key={port} type="button" disabled={disabled} onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();setSelected(n.id);setConnecting({source:n.id,port});}} style={{right:-7,top:(port==='yes'?35:port==='no'?75:NODE_HEIGHT/2)-6}} className={`absolute w-3.5 h-3.5 rounded-full border-2 border-neutral-800 disabled:opacity-60 ${port==='yes'?'bg-emerald-400':port==='no'?'bg-red-400':'bg-amber-500'}`} aria-label={`Conectar saída de ${n.title}${port==='yes'?' SIM':port==='no'?' NÃO':''}`} title={port==='yes'?'SIM':port==='no'?'NÃO':'Saída'}>{port!=='next'&&<span className="absolute left-4 -top-1 text-[10px] font-bold text-gray-300">{port==='yes'?'SIM':'NÃO'}</span>}</button>)}
        </div>)}
      </div></div>
    </div><p className="text-xs text-gray-500 p-3 border-t border-neutral-700">Arraste blocos para mover · Arraste o fundo para navegar · Clique na saída e depois na entrada para conectar · Setas do teclado movem o bloco selecionado.</p>
  </div>;
}

function NodeConfig({node,graph,disabled,updateGraph,onDelete,onDuplicate,setConnecting,onError}){
  if(!node)return <p className="text-xs text-gray-400">Selecione um bloco do fluxograma para configurar.</p>;
  const change=(k,v)=>updateGraph(g=>({...g,nodes:g.nodes.map(n=>n.id===node.id?{...n,[k]:v}:n)}));
  const param=(k,v)=>change('params',{...node.params,[k]:v});
  const edges=graph.edges.filter(e=>e.source===node.id||e.target===node.id);
  const names=id=>graph.nodes.find(n=>n.id===id)?.title||id;
  return <div className="space-y-3"><p className="text-xs text-amber-400 font-semibold">{NODE_TYPES[node.type].kicker}</p><TextField label="Nome do bloco" value={node.title} onChange={v=>change('title',v)} maxLength={100} disabled={disabled}/>
    {['radar','question'].includes(node.type)&&<TextField label="Margem alvo (%)" value={node.params.target} onChange={v=>param('target',v)} type="number" min="0" max="99.99" step="0.01" disabled={disabled}/>}
    {node.type==='question'&&<><TextField label="Pergunte ao Nexus" value={node.params.questionText??QUESTIONS[node.params.question]??''} onChange={v=>{const q=questionFromText(v);const pct=v.match(/(\d+(?:[.,]\d+)?)\s*%/);change('params',{...node.params,questionText:v,question:q,...(q==='below'&&pct?{target:pct[1].replace(',','.')}: {})});}} maxLength={120} list="studio-questions" disabled={disabled}/><datalist id="studio-questions">{Object.values(QUESTIONS).map(q=><option key={q} value={q}/>)}</datalist><p className="text-xs text-gray-500">Consultas disponíveis: margem abaixo da meta, prejuízo, capital, margem média e quantidade de produtos.</p>{!node.params.question&&<p className="text-xs text-amber-400">Pergunta ainda não reconhecida. Selecione ou digite uma das opções.</p>}</>}
    {node.type==='simulation'&&<><TextField label="Variação do preço (%)" value={node.params.priceChange} onChange={v=>param('priceChange',v)} type="number" min="-99.99" max="500" step="0.01" disabled={disabled}/><TextField label="Variação do custo (%)" value={node.params.costChange} onChange={v=>param('costChange',v)} type="number" min="-100" max="500" step="0.01" disabled={disabled}/></>}
    {node.type==='alert'&&<TextField label="Quantidade mínima para alertar" value={node.params.minimum} onChange={v=>param('minimum',v)} type="number" min="1" max="10000" step="1" disabled={disabled}/>}
    {node.type==='decision'&&<TextField label="Quantidade mínima para seguir SIM" value={node.params.minimum} onChange={v=>param('minimum',v)} type="number" min="1" max="10000" step="1" disabled={disabled}/>}
    {node.type==='compare'&&<TextField label="Aumento mínimo de custo (%)" value={node.params.increase} onChange={v=>param('increase',v)} type="number" min="0" max="1000" step="0.01" disabled={disabled}/>}
    {node.type==='task'&&<TextField label="Responsável (informativo)" value={node.params.owner} onChange={v=>param('owner',v)} maxLength={100} disabled={disabled}/>}
    {node.type==='email'&&<TextField label="E-mail autorizado" type="email" value={node.params.recipient} onChange={v=>param('recipient',v)} maxLength={254} disabled={disabled}/>}
    {node.type==='approval'&&<Note>Cria uma proposta para avaliação humana. Não altera preços nem bloqueia os próximos blocos; a decisão fica no painel de ações.</Note>}
    {node.type==='pdf'&&<Note>Gera um PDF de resumo na execução real, disponível no painel de ações.</Note>}
    {node.type==='filter'&&<><Select label="Indicador" value={node.params.metric} onChange={v=>param('metric',v)} options={{margin:'Margem (%)',cost:'Custo (R$)',price:'Preço (R$)',stock:'Estoque'}} disabled={disabled}/><Select label="Comparação" value={node.params.operator} onChange={v=>param('operator',v)} options={{lt:'Menor que',lte:'Menor ou igual',gt:'Maior que',gte:'Maior ou igual'}} disabled={disabled}/><TextField label="Valor" value={node.params.value} onChange={v=>param('value',v)} type="number" step="any" disabled={disabled}/></>}
    {node.type==='variable'&&<><TextField label="Nome da variável (sem espaços)" value={node.params.name} onChange={v=>param('name',v)} maxLength={31} disabled={disabled}/><TextField label="Valor numérico" value={node.params.value} onChange={v=>param('value',v)} type="number" step="any" disabled={disabled}/><Note>Adiciona o campo var_NOME aos produtos do fluxo, sem alterar o cadastro original.</Note></>}
    {node.type==='formula'&&<><Select label="Fórmula segura" value={node.params.expression} onChange={v=>param('expression',v)} options={{'price - cost':'Preço menos custo','price + cost':'Preço mais custo','(price - cost) / price * 100':'Margem calculada (%)'}} disabled={disabled}/><Note>O resultado é armazenado no campo computedValue de cada produto, somente durante o fluxo.</Note></>}
    {node.type==='advanced_filter'&&<><Select label="Indicador 1" value={node.params.metric} onChange={v=>param('metric',v)} options={{margin:'Margem',cost:'Custo',price:'Preço',stock:'Estoque',computedValue:'Resultado da fórmula'}} disabled={disabled}/><Select label="Operador 1" value={node.params.operator} onChange={v=>param('operator',v)} options={{lt:'Menor',lte:'Menor ou igual',gt:'Maior',gte:'Maior ou igual'}} disabled={disabled}/><TextField label="Valor 1" value={node.params.value} onChange={v=>param('value',v)} type="number" step="any" disabled={disabled}/><Select label="Combinação" value={node.params.join} onChange={v=>param('join',v)} options={{and:'E (ambas)',or:'OU (uma delas)'}} disabled={disabled}/><Select label="Indicador 2" value={node.params.metric2} onChange={v=>param('metric2',v)} options={{margin:'Margem',cost:'Custo',price:'Preço',stock:'Estoque',computedValue:'Resultado da fórmula'}} disabled={disabled}/><Select label="Operador 2" value={node.params.operator2} onChange={v=>param('operator2',v)} options={{lt:'Menor',lte:'Menor ou igual',gt:'Maior',gte:'Maior ou igual'}} disabled={disabled}/><TextField label="Valor 2" value={node.params.value2} onChange={v=>param('value2',v)} type="number" step="any" disabled={disabled}/></>}
    {['webhook','import_file','wait','foreach','merge','compare_reports','group_data','excel','whatsapp','storage','confirm','catch_error'].includes(node.type)&&<div className="space-y-2 rounded-lg border border-amber-600/40 bg-amber-500/5 p-2"><p className="text-xs text-amber-400 font-semibold">Bloco V3 · configuração experimental</p><p className="text-xs text-gray-400">Ainda não é possível salvar ou executar fluxos com este bloco. A execução será liberada após a atualização do motor SQL.</p>{Object.entries(node.params||{}).map(([key,value])=><TextField key={key} label={key} value={String(value)} onChange={v=>param(key,v)} maxLength={254} disabled={disabled}/>)}</div>}
    <p className="text-xs text-gray-500">Conexões deste bloco</p>{edges.length===0&&<p className="text-xs text-gray-400">Nenhuma conexão.</p>}{edges.map(e=><div key={e.source+'-'+e.target} className="flex items-center gap-1 text-xs"><span className="flex-1 break-words">{names(e.source)} {e.port==='yes'?'(SIM)':e.port==='no'?'(NÃO)':''} → {names(e.target)}</span><button type="button" disabled={disabled} aria-label="Remover conexão" className="text-red-400 disabled:opacity-40 p-1" onClick={()=>updateGraph(g=>({...g,edges:g.edges.filter(x=>!(x.source===e.source&&x.target===e.target))}))}><X size={16}/></button></div>)}
    <div className="flex flex-wrap gap-2">{(node.type==='decision'?['yes','no']:['next']).map(port=><Button key={port} disabled={disabled} onClick={()=>{onError('');setConnecting({source:node.id,port});}}><Link2 size={15}/> Conectar {port==='yes'?'SIM':port==='no'?'NÃO':''}</Button>)}<Button disabled={disabled||graph.nodes.length>=30} onClick={onDuplicate}><Copy size={15}/> Duplicar</Button><Button disabled={disabled} onClick={onDelete}><Trash2 size={15}/> Remover</Button></div></div>;
}


import {printReport} from './printReport'
const types=['radar','simulation','question','filter','report','alert','decision','compare','task','approval','pdf']
export function evaluateFlow(draft,products,prior={}){
 validateDraft(draft)
 const graph=draft.graph,lines=[],tasks=[]
 let rows=analyzeProducts(products,draft.mode),node=orderedNodes(graph)[0],pdf=false
 while(node){
  const p=node.params
  let port='next',answer=''
  const below=()=>rows.filter(r=>r.valid&&r.marginPct<Number(p.target))
  switch(node.type){
   case 'radar':rows=below();break
   case 'simulation':rows=analyzeProducts(rows.map(r=>({...r,cost:r.cost==null?null:r.cost*(1+p.costChange/100),price:r.valid?r.price*(1+p.priceChange/100):null})),draft.mode);break
   case 'filter':rows=rows.filter(r=>{const a=r[p.metric==='margin'?'marginPct':p.metric],b=Number(p.value);return a!=null&&({gt:a>b,gte:a>=b,lt:a<b,lte:a<=b})[p.operator]});break
   case 'decision':port=rows.length>=Number(p.minimum)?'yes':'no';answer=port==='yes'?'Sim':'Não';break
   case 'compare':if(!Object.keys(prior).length)answer='Primeira leitura. Execute para registrar a base.';rows=rows.filter(r=>prior[r.id]>0&&r.cost>=prior[r.id]*(1+p.increase/100));break
   case 'alert':answer=rows.length>=Number(p.minimum)?'Alerta ativo':'Abaixo do limite';break
   case 'question':{
    const valid=rows.filter(r=>r.valid)
    answer=QUESTIONS[p.question]+' '+({below:below().length,loss:valid.filter(r=>r.profit<0).length,count:rows.length,capital:brl(rows.reduce((a,r)=>a+r.stockCost,0)),margin:percent(valid.reduce((a,r)=>a+r.marginPct,0)/valid.length)})[p.question];break}
   case 'pdf':pdf=true;break
   case 'task':case 'approval':if(rows.length)tasks.push({title:node.title+' · '+draft.name,owner:p.owner||'',notes:rows.map(r=>r.code+' '+r.name).join(', '),deadline:'',status:'Pendente'});break
   case 'report':answer='Lucro potencial '+brl(rows.reduce((a,r)=>a+r.stockProfit,0));break
   default:throw Error('Bloco sem execução local.')
  }
  lines.push(node.title+' · '+rows.length+' produtos '+answer)
  const edge=graph.edges.find(e=>e.source===node.id&&(e.port||'next')===port)
  node=edge&&graph.nodes.find(n=>n.id===edge.target)
 }
 return {lines,tasks,pdf,rows}
}
export default function FlowStudio({companyId,products}){
 const [draft,setDraft]=useState(()=>template('margin')),[flows,setFlows]=useState([]),[selected,setSelected]=useState('radar'),[connecting,setConnecting]=useState(null),[error,setError]=useState(''),[result,setResult]=useState(null),[type,setType]=useState('filter')
 const node=draft.graph.nodes.find(n=>n.id===selected),disabled=false
 const edit=patch=>{setDraft(d=>({...d,...patch}));setResult(null);setError('')}
 const updateGraph=fn=>edit({graph:fn(draft.graph)})
 const act=fn=>{try{setError('');fn()}catch(e){setError(e.message)}}
 useEffect(()=>{act(()=>setFlows(readLocal(companyId,'flows',[])))},[companyId])
 const persist=next=>{writeLocal(companyId,'flows',next);setFlows(next)}
 const choose=f=>{setDraft(f);setSelected(f.graph.nodes[0]?.id);setConnecting(null);setResult(null);setError('')}
 const save=()=>act(()=>{
  validateDraft(draft)
  const f={...draft,id:draft.id||crypto.randomUUID()}
  persist([f,...flows.filter(x=>x.id!==f.id)]);choose(f)
 })
 const run=commit=>act(()=>{
  const r=evaluateFlow(draft,products,draft.prior)
  if(commit){
   if(!draft.id)throw Error('Salve o fluxo primeiro.')
   if(r.tasks.length&&!window.confirm('Criar '+r.tasks.length+' pendência(s) no Plano de Ação?'))return
   const record={date:new Date().toLocaleString('pt-BR'),lines:r.lines}
   const f={...draft,prior:Object.fromEntries(products.map(p=>[p.id,p.cost])),runs:[record,...(draft.runs||[])].slice(0,30)}
   persist([f,...flows.filter(x=>x.id!==f.id)]);setDraft(f)
   if(r.tasks.length)writeLocal(companyId,'tasks',[...r.tasks.map(t=>({...t,id:crypto.randomUUID()})),...readLocal(companyId,'tasks',[])])
   if(r.pdf)printReport([draft.name,...r.lines,...r.rows.map(x=>x.name+' · '+brl(x.price))])
  }
  setResult(r)
 })
 return <section className="panel space-y-4 min-w-0">
 <h2 className="font-bold text-xl">Fluxos comerciais</h2>
 <p className="small">Execução manual neste navegador. Testar exibe uma prévia. Executar salva o fluxo e registra os resultados sem alterar preços. Aprovações entram como tarefas de revisão.</p>
 <div className="flex flex-wrap gap-2">
 <select aria-label="Fluxos salvos" className="field" value={draft.id||''} onChange={e=>choose(flows.find(x=>x.id===e.target.value)||template('margin'))}><option value="">Novo fluxo</option>{flows.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>
 <input aria-label="Nome do fluxo" className="field" value={draft.name} onChange={e=>edit({name:e.target.value})}/>
 <button className="secondary" onClick={save}>Salvar fluxo</button>
 <button className="secondary" onClick={()=>run(false)}>Testar</button>
 <button className="primary" disabled={!draft.id} onClick={()=>run(true)}>Executar</button>
 {draft.id&&<button className="secondary" onClick={()=>act(()=>{if(window.confirm('Excluir este fluxo e seu histórico local?')){persist(flows.filter(x=>x.id!==draft.id));choose(template('margin'))}})}>Excluir fluxo</button>}
 </div>
 <div className="flex gap-2 flex-wrap"><select className="field" aria-label="Bloco" value={type} onChange={e=>setType(e.target.value)}>{types.map(t=><option key={t} value={t}>{NODE_TYPES[t].title}</option>)}</select><button className="secondary" onClick={()=>{const n=makeNode(type,60,100);updateGraph(g=>({...g,nodes:[...g.nodes,n]}));setSelected(n.id)}}>Adicionar bloco</button></div>
 {error&&<p role="alert">{error}</p>}
 <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_260px]"><Canvas key={draft.id||'new'} graph={draft.graph} selected={selected} setSelected={setSelected} updateGraph={updateGraph} disabled={disabled} connecting={connecting} setConnecting={setConnecting} onError={setError}/><aside className="min-w-0">{node&&<NodeConfig node={node} graph={draft.graph} disabled={disabled} updateGraph={updateGraph} setConnecting={setConnecting} onError={setError} onDelete={()=>{updateGraph(g=>({...g,nodes:g.nodes.filter(n=>n.id!==selected),edges:g.edges.filter(e=>e.source!==selected&&e.target!==selected)}));setSelected(null);setConnecting(null);}} onDuplicate={()=>{const n={...makeNode(node.type,node.x+35,node.y+40),title:node.title,params:{...node.params}};updateGraph(g=>({...g,nodes:[...g.nodes,n]}));setSelected(n.id);}}/>}</aside></div>
 {result&&<div>{result.lines.map((l,i)=><p key={i}>{l}</p>)}<details><summary>Produtos ({result.rows.length})</summary><div className="max-h-64 overflow-auto">{result.rows.map(r=><p key={r.id}>{r.name} · {r.valid?brl(r.price):'Sem preço'} · {percent(r.marginPct)}</p>)}</div></details></div>}
 {draft.runs?.map((r,i)=><details key={i}><summary>{r.date}</summary>{r.lines.map((l,j)=><p key={j}>{l}</p>)}</details>)}
 </section>
}