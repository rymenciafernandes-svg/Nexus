import React,{useState} from 'react';
import {Player} from '@remotion/player';
import {NexusIntro,nexusVideo} from './NexusIntro';
export default function NexusVideoCard(){
 const [expanded,setExpanded]=useState(false);
 return <section className="panel space-y-4">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Conheça o NEXUS</h2><p className="small mt-1">Uma apresentação animada dos módulos da plataforma.</p></div><button type="button" className="secondary" onClick={()=>setExpanded(v=>!v)}>{expanded?'Ocultar vídeo':'Ver apresentação'}</button></div>
  {expanded&&<div className="overflow-hidden rounded-xl border border-[#315443] bg-[#08130f]"><Player component={NexusIntro} compositionWidth={nexusVideo.width} compositionHeight={nexusVideo.height} durationInFrames={nexusVideo.durationInFrames} fps={nexusVideo.fps} controls autoPlay={false} loop={false} style={{width:'100%',aspectRatio:'16 / 9'}}/></div>}
 </section>;
}
