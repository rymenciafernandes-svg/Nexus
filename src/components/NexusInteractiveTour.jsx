import React,{useEffect,useState} from 'react';
import {Package,FileText,BarChart3,ArrowRight,ArrowLeft,Play,RotateCcw,CheckCircle2,ClipboardCheck,TrendingUp,ReceiptText} from 'lucide-react';
const chapters=[
 {key:'intro',eyebrow:'BEM-VINDO AO NEXUS',title:'Uma plataforma. Todos os setores.',description:'Conheça como o NEXUS organiza o trabalho da sua empresa, em uma apresentação que você controla.',features:['Estoque','Faturamento','Comercial'],Icon:CheckCircle2},
 {key:'stock',eyebrow:'01 · ESTOQUE',title:'Mais controle no dia a dia.',description:'Organize as conferências de estoque e acesse as rotinas de produtos em um só lugar.',features:['Importação e contagem XPERT','Uniformes e validades','Relatórios e cartazes'],Icon:Package,route:'stock-overview'},
 {key:'billing',eyebrow:'02 · FATURAMENTO',title:'Documentos e prazos organizados.',description:'Prepare ordens de compra, acompanhe registros e gerencie as rotinas de faturamento.',features:['Ordens de compra','Registro de notas fiscais','Vencimento de clientes'],Icon:ReceiptText,route:'purchase-order'},
 {key:'commercial',eyebrow:'03 · COMERCIAL',title:'Informação para decidir melhor.',description:'Analise margens, simule preços e acompanhe a evolução comercial.',features:['Análise inteligente','Simulação de margem','Histórico de preços'],Icon:TrendingUp,route:'analysis'},
 {key:'finish',eyebrow:'NEXUS · GESTÃO INTEGRADA',title:'Pronto para explorar?',description:'Escolha um módulo e comece a utilizar as ferramentas disponíveis para sua empresa.',features:['Estoque','Faturamento','Comercial'],Icon:ClipboardCheck}
];
export default function NexusInteractiveTour({onNavigate}){
 const [open,setOpen]=useState(false),[step,setStep]=useState(0),[anim,setAnim]=useState(false);
 const chapter=chapters[step];const Icon=chapter.Icon;
 useEffect(()=>{setAnim(false);const id=requestAnimationFrame(()=>setAnim(true));return()=>cancelAnimationFrame(id)},[step,open]);
 const go=(n)=>setStep(Math.max(0,Math.min(chapters.length-1,n)));
 return <section className="panel overflow-hidden">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <div><div className="text-xs font-semibold tracking-widest text-nexus-400">APRESENTAÇÃO INTERATIVA</div><h2 className="mt-2 text-lg font-bold">Conheça o NEXUS</h2><p className="small mt-1">Explore cada área no seu ritmo, sem precisar assistir a um vídeo.</p></div>
   <button type="button" className="primary inline-flex items-center gap-2" onClick={()=>{setOpen(v=>!v);if(!open)setStep(0)}}>{open?'Fechar apresentação':<><Play size={16}/>Explorar plataforma</>}</button>
  </div>
  {open&&<div className="mt-5 overflow-hidden rounded-2xl border border-[var(--nx-outline)] bg-[var(--nx-depth)]">
   <div className="flex flex-wrap gap-2 border-b border-[var(--nx-outline)] p-3 sm:p-4" role="tablist" aria-label="Etapas da apresentação">{chapters.map((c,i)=><button key={c.key} role="tab" aria-selected={i===step} type="button" onClick={()=>go(i)} className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${i===step?'bg-nexus-500 text-[var(--nx-depth)]':'bg-[var(--nx-hover)] text-[var(--nx-dim)] hover:bg-[var(--nx-selected)]'}`}>{String(i+1).padStart(2,'0')} {['Início','Estoque','Faturamento','Comercial','Final'][i]}</button>)}</div>
   <div className="relative grid min-h-[350px] gap-7 p-5 sm:p-9 lg:grid-cols-[1.1fr_.9fr] lg:items-center lg:p-12" style={{background:'radial-gradient(circle at 85% 25%,var(--nx-selected) 0%,var(--nx-sidebar) 52%,var(--nx-depth) 100%)'}}>
    <div className="transition-all duration-500" style={{opacity:anim?1:0,transform:anim?'translateY(0)':'translateY(15px)'}}>
     <p className="mb-4 text-xs font-bold tracking-[.2em] text-nexus-300">{chapter.eyebrow}</p>
     <h3 className="max-w-xl text-3xl font-extrabold leading-tight text-white sm:text-4xl">{chapter.title}</h3>
     <p className="mt-5 max-w-lg text-sm leading-7 text-[var(--nx-dim)] sm:text-base">{chapter.description}</p>
     {chapter.route&&<button type="button" className="mt-6 inline-flex items-center gap-2 rounded-lg border border-nexus-400/50 px-4 py-2.5 text-sm font-semibold text-nexus-300 hover:bg-nexus-400/10" onClick={()=>onNavigate?.(chapter.route)}>Abrir este módulo <ArrowRight size={16}/></button>}
     {step===4&&<button type="button" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-nexus-500 px-4 py-2.5 text-sm font-bold text-[var(--nx-depth)]" onClick={()=>{setOpen(false);setStep(0)}}>Concluir apresentação <CheckCircle2 size={17}/></button>}
    </div>
    <div className="rounded-2xl border border-[var(--nx-outline)] bg-[var(--nx-panel)] p-5 shadow-2xl transition-all duration-500 sm:p-7" style={{opacity:anim?1:0,transform:anim?'scale(1)':'scale(.97)'}}>
     <div className="mb-5 flex items-center justify-between"><div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--nx-selected)] text-nexus-300"><Icon size={26}/></div><span className="text-xs font-bold tracking-widest text-[var(--nx-light)]">NEXUS / {String(step+1).padStart(2,'0')}</span></div>
     <p className="mb-4 text-sm font-semibold text-white">O que você encontra aqui</p>
     <div className="space-y-3">{chapter.features.map((feature,i)=><div key={feature} className="flex items-center gap-3 rounded-xl border border-[var(--nx-outline)] bg-[var(--nx-hover)] p-3 text-sm text-[var(--nx-ink)]" style={{transition:'transform .4s,opacity .4s',transitionDelay:`${i*70}ms`,transform:anim?'translateX(0)':'translateX(12px)',opacity:anim?1:0}}><CheckCircle2 size={18} className="shrink-0 text-nexus-400"/>{feature}</div>)}</div>
    </div>
   </div>
   <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--nx-outline)] p-4">
    <span className="text-xs text-[var(--nx-dim)]">Etapa {step+1} de {chapters.length}</span>
    <div className="flex items-center gap-2"><button type="button" className="secondary inline-flex items-center gap-1" onClick={()=>go(0)} aria-label="Reiniciar apresentação"><RotateCcw size={15}/></button><button type="button" className="secondary inline-flex items-center gap-1" disabled={step===0} onClick={()=>go(step-1)}><ArrowLeft size={15}/>Anterior</button><button type="button" className="primary inline-flex items-center gap-1" disabled={step===chapters.length-1} onClick={()=>go(step+1)}>Próximo<ArrowRight size={15}/></button></div>
   </div>
  </div>}
 </section>;
}
