import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Player} from '@remotion/player';
import {Volume2,VolumeX,Play} from 'lucide-react';
import {NexusIntro,nexusVideo} from './NexusIntro';

// Trilha instrumental original, sintetizada no navegador, sem arquivos ou músicas de terceiros.
function makeSound(){
 if(typeof window==='undefined')return null;
 const AC=window.AudioContext||window.webkitAudioContext;
 if(!AC)return null;
 const ctx=new AC(),master=ctx.createGain();master.gain.value=.65;master.connect(ctx.destination);
 let timer=null,beat=0;
 const notes=[164.81,196,246.94,196,146.83,196,220,196,130.81,164.81,196,164.81,146.83,185,220,185];
 const tone=(frequency,start,duration,level=.13)=>{
  const osc=ctx.createOscillator(),gain=ctx.createGain();
  osc.type='sine';osc.frequency.value=frequency;
  gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(level,start+.035);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
  osc.connect(gain);gain.connect(master);osc.start(start);osc.stop(start+duration+.02);
 };
 return {
  start:()=>{if(ctx.state==='suspended')ctx.resume();if(timer!==null)return;const tick=()=>{const now=ctx.currentTime+.03;tone(notes[beat%notes.length],now,.44,.16);if(beat%4===0)tone(notes[beat%notes.length]/2,now,1.6,.1);beat++};tick();timer=window.setInterval(tick,500)},
  stop:()=>{if(timer!==null){window.clearInterval(timer);timer=null}},
  reset:()=>{beat=0},
  close:()=>{if(timer!==null)window.clearInterval(timer);timer=null;ctx.close()}
 };
}
export default function NexusVideoCard(){
 const [expanded,setExpanded]=useState(true),[muted,setMuted]=useState(false);
 const sound=useRef(null),playing=useRef(false),player=useRef(null);
 const stop=useCallback(()=>{playing.current=false;sound.current?.stop()},[]);
 useEffect(()=>()=>{sound.current?.close();sound.current=null},[]);
 const mutedRef=useRef(muted);mutedRef.current=muted;
 const start=useCallback(()=>{playing.current=true;if(!mutedRef.current){if(!sound.current)sound.current=makeSound();sound.current?.start()}},[]);
 useEffect(()=>{const instance=player.current;if(!instance)return;instance.addEventListener('play',start);instance.addEventListener('pause',stop);instance.addEventListener('ended',stop);return ()=>{instance.removeEventListener('play',start);instance.removeEventListener('pause',stop);instance.removeEventListener('ended',stop)}},[expanded,start,stop]);
 const toggleMute=()=>{const next=!muted;setMuted(next);mutedRef.current=next;if(next){sound.current?.stop()}else{if(!sound.current)sound.current=makeSound();sound.current?.start()}};
 const playWithSound=()=>{if(!sound.current)sound.current=makeSound();mutedRef.current=false;setMuted(false);sound.current?.start();player.current?.play();playing.current=true};
 const replay=()=>{stop();sound.current?.reset();player.current?.seekTo(0);playWithSound()};
 return <section className="panel space-y-4">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">NEXUS em 30 segundos</h2><p className="small mt-1">Uma nova apresentação da plataforma, com trilha instrumental. Use o botão de som para controlar o áudio.</p></div><div className="flex items-center gap-2"><button type="button" className="secondary inline-flex items-center gap-2" onClick={toggleMute} aria-label={muted?'Ativar áudio':'Silenciar áudio'}>{muted?<VolumeX size={17}/>:<Volume2 size={17}/>} {muted?'Ativar som':'Som ligado'}</button><button type="button" className="secondary" onClick={()=>{if(expanded)stop();setExpanded(v=>!v)}}>{expanded?'Ocultar':'Mostrar vídeo'}</button></div></div>
  {expanded&&<div className="overflow-hidden rounded-xl border border-[var(--nx-outline)] bg-[var(--nx-canvas)]"><Player ref={player} component={NexusIntro} compositionWidth={nexusVideo.width} compositionHeight={nexusVideo.height} durationInFrames={nexusVideo.durationInFrames} fps={nexusVideo.fps} controls autoPlay={false} loop={false} style={{width:'100%',aspectRatio:'16 / 9'}}/><div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--nx-outline)] bg-[var(--nx-field)] px-4 py-3"><button type="button" className="primary inline-flex items-center gap-2" onClick={playWithSound}><Play size={17}/> Reproduzir com som</button><span className="text-xs text-[var(--nx-dim)]">30 segundos · 5 cenas · áudio original opcional</span><button type="button" className="secondary inline-flex items-center gap-2" onClick={replay}><Play size={15}/>Reiniciar vídeo</button></div></div>}
 </section>;
}
