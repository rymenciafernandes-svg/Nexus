import React from 'react';
import {AbsoluteFill,interpolate,spring,useCurrentFrame,useVideoConfig} from 'remotion';

const C={bg:'var(--nx-depth)',green:'var(--nx-shine)',deep:'var(--nx-hover)',line:'var(--nx-line)',white:'var(--nx-ink)',muted:'var(--nx-dim)',gold:'var(--nx-light)'};
const FPS=30,BEAT=180;
const steps=[
 {tag:'NEXUS · GESTÃO INTEGRADA',title:'A gestão evoluiu.',sub:'Conheça uma nova forma de organizar sua empresa.',metric:'NEXUS',rows:['ESTOQUE','FATURAMENTO','COMERCIAL'],accent:'var(--nx-shine)'},
 {tag:'ESTOQUE',title:'Tudo sob controle.',sub:'Conferências, produtos, validades e relatórios.',metric:'2.773',rows:['Importação XPERT','Contagem de estoque','Relatórios e cartazes'],accent:'var(--nx-light)'},
 {tag:'FATURAMENTO',title:'Mais agilidade.',sub:'Ordens de compra, notas fiscais e acompanhamento.',metric:'OC',rows:['Gerador de ordens','Envio de documentos','Vencimentos e clientes'],accent:'var(--nx-light)'},
 {tag:'COMERCIAL',title:'Decida com dados.',sub:'Analise margens e simule novos cenários.',metric:'%',rows:['Análise inteligente','Simular margem','Histórico de preços'],accent:'var(--nx-light)'},
 {tag:'NEXUS',title:'Sua empresa. Seu ritmo.',sub:'Estoque, faturamento e comercial em um só lugar.',metric:'N',rows:['ORGANIZAÇÃO','CLAREZA','CONTROLE'],accent:'var(--nx-shine)'}
];
const ease=(frame,start,end)=>interpolate(frame,[start,end],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
const Card=({text,index,local,color})=>{const p=spring({frame:local-18-index*9,fps:FPS,config:{damping:19,stiffness:85}});return <div style={{display:'flex',alignItems:'center',gap:17,opacity:p,transform:`translateX(${(1-p)*48}px)`,background:'var(--nx-hover)',border:'1px solid var(--nx-outline)',borderRadius:15,padding:'18px 20px',fontSize:22,fontWeight:700}}><span style={{width:13,height:13,background:color,borderRadius:4,boxShadow:'0 0 18px '+color}}/>{text}</div>};
export const NexusIntro=()=>{
 const frame=useCurrentFrame();const {fps}=useVideoConfig();const idx=Math.min(4,Math.floor(frame/BEAT));const local=frame-idx*BEAT;const s=steps[idx];
 const enter=spring({frame:local,fps,config:{damping:18,stiffness:70}});
 const opacity=interpolate(local,[0,16,156,179],[0,1,1,0],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
 const sweep=(frame*2)%180;const drift=interpolate(frame,[0,900],[0,150]);
 return <AbsoluteFill style={{background:C.bg,fontFamily:'Arial,Helvetica,sans-serif',color:C.white,overflow:'hidden'}}>
  <AbsoluteFill style={{background:'radial-gradient(ellipse at 88% 45%,var(--nx-selected) 0%,var(--nx-depth) 42%,var(--nx-depth) 77%)'}}/>
  <AbsoluteFill style={{backgroundImage:'linear-gradient(color-mix(in srgb,var(--nx-shine) 19%,transparent) 1px,transparent 1px),linear-gradient(90deg,color-mix(in srgb,var(--nx-shine) 19%,transparent) 1px,transparent 1px)',backgroundSize:'95px 95px',opacity:.3,transform:`translateX(${drift%95}px)`}}/>
  <div style={{position:'absolute',top:-280,right:-180,width:740,height:740,border:'1px solid color-mix(in srgb,var(--nx-shine) 27%,transparent)',borderRadius:'50%',boxShadow:'0 0 0 85px color-mix(in srgb,var(--nx-shine) 3%,transparent),0 0 0 180px color-mix(in srgb,var(--nx-shine) 3%,transparent)'}}/>
  <div style={{position:'absolute',top:50,left:75,display:'flex',alignItems:'center',gap:20,color:C.green}}>
   <div style={{width:54,height:54,border:'3px solid '+C.green,borderRadius:13,display:'flex',alignItems:'center',justifyContent:'center',fontSize:37,fontWeight:900,transform:`rotate(${(1-enter)*-22}deg)`}}>N</div>
   <span style={{fontSize:32,fontWeight:900,letterSpacing:9}}>NEXUS</span>
  </div>
  <div style={{position:'absolute',left:75,right:75,top:150,bottom:105,display:'flex',alignItems:'center',gap:75,opacity}}>
   <div style={{flex:1.15,transform:`translateY(${(1-enter)*45}px)`}}>
    <div style={{fontSize:19,fontWeight:900,letterSpacing:5,color:C.green,marginBottom:28}}>{s.tag}</div>
    <div style={{fontSize:idx===4?76:82,fontWeight:900,letterSpacing:-4,lineHeight:1.06,maxWidth:700}}>{s.title}</div>
    <div style={{fontSize:29,color:C.muted,marginTop:30,lineHeight:1.4,maxWidth:620}}>{s.sub}</div>
    <div style={{width:110,height:6,background:C.green,borderRadius:5,marginTop:38,transformOrigin:'left',transform:`scaleX(${ease(local,12,65)})`}}/>
   </div>
   <div style={{flex:.85,perspective:900}}>
    <div style={{border:'1px solid var(--nx-control)',borderRadius:28,padding:30,background:'linear-gradient(145deg,var(--nx-hover),var(--nx-depth))',boxShadow:'0 35px 90px #0009',transform:`rotateY(${(1-enter)*-16}deg) scale(${.94+.06*enter})`}}>
     <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:26}}><span style={{fontSize:16,letterSpacing:3,color:C.muted,fontWeight:700}}>VISÃO GERAL</span><span style={{border:'1px solid var(--nx-control)',padding:'7px 12px',borderRadius:20,fontSize:13,color:C.green}}>● ONLINE</span></div>
     <div style={{height:132,border:'1px solid var(--nx-control)',background:'var(--nx-hover)',borderRadius:17,display:'flex',alignItems:'center',justifyContent:'center',marginBottom:20,overflow:'hidden'}}>
      <span style={{fontSize:s.metric.length>4?70:91,fontWeight:900,letterSpacing:-4,color:s.accent,transform:`scale(${.8+.2*ease(local,4,42)})`,textShadow:'0 0 35px color-mix(in srgb,var(--nx-shine) 27%,transparent)'}}>{s.metric}</span>
     </div>
     <div style={{display:'flex',flexDirection:'column',gap:12}}>{s.rows.map((row,i)=><Card key={row} text={row} index={i} local={local} color={s.accent}/>)}</div>
    </div>
   </div>
  </div>
  <div style={{position:'absolute',bottom:50,left:75,right:75,display:'flex',alignItems:'center',justifyContent:'space-between',fontSize:17,color:C.muted,letterSpacing:2}}><span>PLATAFORMA DE GESTÃO INTEGRADA</span><div style={{display:'flex',alignItems:'center',gap:16}}><div style={{width:160,height:4,background:'var(--nx-outline)',borderRadius:4,overflow:'hidden'}}><div style={{width:`${(frame/900)*100}%`,height:'100%',background:C.green}}/></div><span>{String(idx+1).padStart(2,'0')} / 05</span></div></div>
  <div style={{position:'absolute',top:0,left:`${sweep}%`,height:'100%',width:2,background:'linear-gradient(transparent,color-mix(in srgb,var(--nx-light) 25%,transparent),transparent)',opacity:.18}}/>
 </AbsoluteFill>;
};
export const nexusVideo={fps:FPS,width:1280,height:720,durationInFrames:900};
