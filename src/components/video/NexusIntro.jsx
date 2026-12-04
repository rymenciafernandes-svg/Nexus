import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';

const palette={bg:'#08130f',panel:'#14271e',edge:'#315443',green:'#4cdaa1',white:'#f2fff8',muted:'#9eb9aa'};
const scenes=[
 {eyebrow:'PLATAFORMA INTEGRADA',title:'NEXUS',subtitle:'Sua gestão, em um só lugar.',items:['ESTOQUE','FATURAMENTO','COMERCIAL']},
 {eyebrow:'ESTOQUE',title:'Controle com organização.',subtitle:'Importação XPERT, contagens, uniformes e validades.',items:['Importação e Contagem','Relatórios de Estoque','Gerador de Cartazes']},
 {eyebrow:'FATURAMENTO',title:'Rotinas mais simples.',subtitle:'Ordens de compra, notas fiscais e vencimentos.',items:['Gerador de Ordens','Envio de Ordens','Clientes de Faturamento']},
 {eyebrow:'COMERCIAL',title:'Decisões com dados.',subtitle:'Margem, simulações e evolução de preços.',items:['Análise Inteligente','Simular Margem','Histórico de Preços']},
 {eyebrow:'NEXUS',title:'Tudo conectado à sua gestão.',subtitle:'Uma plataforma. Mais clareza para o dia a dia.',items:['ESTOQUE','FATURAMENTO','COMERCIAL']}
];
const FPS=30,SCENE_FRAMES=180;
const Pill=({label,index,progress})=><div style={{padding:'16px 22px',border:'1px solid '+palette.edge,borderRadius:15,background:'rgba(43,107,77,.2)',fontSize:21,fontWeight:600,opacity:progress,transform:`translateY(${(1-progress)*(22+index*7)}px)`}}>{label}</div>;
export const NexusIntro=()=>{
 const frame=useCurrentFrame();const {fps}=useVideoConfig();
 const sceneIndex=Math.min(scenes.length-1,Math.floor(frame/SCENE_FRAMES));
 const scene=scenes[sceneIndex];const local=frame-sceneIndex*SCENE_FRAMES;
 const enter=spring({frame:local,fps,config:{damping:18,stiffness:85}});
 const opacity=interpolate(local,[0,15,155,179],[0,1,1,0],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
 const x=interpolate(local,[0,32],[42,0],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
 const glow=interpolate(frame,[0,900],[0.12,0.3],{extrapolateRight:'clamp'});
 return <AbsoluteFill style={{background:palette.bg,color:palette.white,fontFamily:'Arial, sans-serif',overflow:'hidden'}}>
  <AbsoluteFill style={{background:`radial-gradient(circle at 85% 20%,rgba(54,211,144,${glow}),transparent 42%),linear-gradient(140deg,#07110d,#10281b)`}}/>
  <AbsoluteFill style={{opacity:.15,backgroundImage:'linear-gradient(#5cb58c 1px, transparent 1px),linear-gradient(90deg,#5cb58c 1px, transparent 1px)',backgroundSize:'80px 80px'}}/>
  <div style={{position:'absolute',top:55,left:88,display:'flex',gap:20,alignItems:'center',fontWeight:900,fontSize:36,letterSpacing:8,color:palette.green}}>
   <div style={{border:'3px solid '+palette.green,borderRadius:14,width:52,height:52,display:'flex',alignItems:'center',justifyContent:'center',letterSpacing:0}}>N</div>NEXUS
  </div>
  <div style={{position:'absolute',left:88,right:88,top:170,bottom:95,display:'flex',alignItems:'center',gap:65,opacity,transform:`translateX(${x}px)`}}>
   <div style={{flex:1.05}}>
    <div style={{color:palette.green,letterSpacing:5,fontWeight:800,fontSize:21,marginBottom:26}}>{scene.eyebrow}</div>
    <div style={{fontSize:sceneIndex===0?106:76,lineHeight:1.08,fontWeight:900,letterSpacing:-3,maxWidth:680}}>{scene.title}</div>
    <div style={{color:palette.muted,fontSize:30,lineHeight:1.45,marginTop:32,maxWidth:660}}>{scene.subtitle}</div>
   </div>
   <div style={{flex:.9,background:'rgba(15,36,26,.92)',border:'1px solid '+palette.edge,borderRadius:28,padding:32,boxShadow:'0 28px 70px #0008'}}>
    <div style={{display:'flex',gap:10,marginBottom:30}}>{['#4cdaa1','#b3d6c3','#4cdaa1'].map((color,i)=><span key={i} style={{width:11,height:11,borderRadius:'50%',background:color,opacity:.7}}/>)}</div>
    <div style={{fontSize:18,color:palette.muted,marginBottom:20}}>MÓDULOS DO NEXUS</div>
    <div style={{display:'flex',flexDirection:'column',gap:14}}>{scene.items.map((item,i)=><Pill key={item} label={item} index={i} progress={spring({frame:local-8-i*8,fps,config:{damping:18}})}/>)}</div>
    <div style={{height:8,borderRadius:10,background:'#234331',marginTop:28,overflow:'hidden'}}><div style={{height:'100%',width:`${Math.max(0,Math.min(100,enter*100))}%`,background:palette.green}}/></div>
   </div>
  </div>
  <div style={{position:'absolute',bottom:45,left:88,right:88,display:'flex',justifyContent:'space-between',color:palette.muted,fontSize:18,letterSpacing:2}}><span>PLATAFORMA DE GESTÃO INTEGRADA</span><span>{String(sceneIndex+1).padStart(2,'0')} / 05</span></div>
 </AbsoluteFill>;
};
export const nexusVideo={fps:FPS,width:1280,height:720,durationInFrames:SCENE_FRAMES*scenes.length};
