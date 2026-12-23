import {useEffect,useRef,useState} from 'react'

const friends=['Círculo curioso','Triângulo assustado','Quadrado rabugento']
const motions=['roll','jump','skid']
const css=`
.hf-layer{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.hf-pal{position:absolute;pointer-events:auto;cursor:pointer;touch-action:manipulation;background:none;border:0;padding:0;transition:top .56s cubic-bezier(.22,.72,.22,1),left .56s cubic-bezier(.22,.72,.22,1);border-radius:30%;color:var(--nx-shine)}
.hf-pal:focus-visible{outline:2px solid var(--nx-light);outline-offset:2px}
.hf-pal svg{width:100%;height:100%;overflow:visible;filter:drop-shadow(0 6px 9px #0004);animation:hfFloat 4s ease-in-out infinite}
.hf-blink{transform-box:fill-box;transform-origin:center;animation:hfBlink 5s infinite}
.hf-eyes{transform:translate(var(--gx,0px),var(--gy,0px));transition:transform .13s}
.hf-pal:hover svg{filter:drop-shadow(0 0 10px rgb(var(--nx-accent-rgb)/.38))}
.hf-roll svg{animation:hfRoll .61s ease-in-out}
.hf-jump svg{animation:hfJump .61s ease-in-out}
.hf-skid svg{animation:hfSkid .61s ease-in-out}
.hf-oops svg{animation:hfOops .45s ease-in-out}
.hf-yay svg{animation:hfJump .68s ease-in-out infinite}
@keyframes hfFloat{50%{transform:translateY(-5%) rotate(4deg)}}
@keyframes hfBlink{0%,91%,96%,100%{transform:scaleY(1)}93%{transform:scaleY(.06)}}
@keyframes hfRoll{50%{transform:rotate(190deg) scale(.8)}100%{transform:rotate(360deg)}}
@keyframes hfJump{25%{transform:scale(1.12,.84)}55%{transform:translateY(-32%) rotate(-12deg)}80%{transform:scale(1.08,.92)}}
@keyframes hfSkid{32%{transform:skew(-13deg) rotate(-9deg)}75%{transform:rotate(10deg)}}
@keyframes hfOops{25%,75%{transform:translateX(-6%)}50%{transform:translateX(6%)}}
@media(prefers-reduced-motion:reduce){.hf-pal,.hf-pal svg,.hf-eyes,.hf-blink{transition:none!important;animation:none!important}}
`

export default function LoginFriends({error,celebrate=false}){
 const layer=useRef(null),timers=useRef([])
 const [layout,setLayout]=useState(null),[slots,move]=useState([0,5,3]),[running,run]=useState([false,false,false]),[focus,look]=useState('')
 useEffect(()=>{
  const el=layer.current,card=el.nextElementSibling
  function measure(){
   const w=el.clientWidth,h=el.clientHeight
   const side=celebrate?w>660:card.offsetLeft>=84
   const room=celebrate?100:side?card.offsetLeft:card.offsetTop
   const size=Math.floor(Math.min(side?86:58,room*.68,(side?h:w)/5))
   setLayout(size<44?null:{w,h,side,room,size})
  }
  const observer=new ResizeObserver(measure)
  observer.observe(el);observer.observe(card);measure()
  function gaze(x,y){
   for(const pal of el.querySelectorAll('.hf-pal')){
    const b=pal.getBoundingClientRect(),dx=x-b.left-b.width/2,dy=y-b.top-b.height/2
    const scale=4/Math.max(60,Math.hypot(dx,dy))
    pal.style.setProperty('--gx',dx*scale+'px');pal.style.setProperty('--gy',dy*scale+'px')
   }
  }
  function point(e){if(!el.dataset.focus)gaze(e.clientX,e.clientY)}
  function field(e){
   const type=e.type==='focusin'?e.target.type:''
   el.dataset.focus=['password','email'].includes(type)?type:''
   look(el.dataset.focus)
   if(type==='email'){const b=e.target.getBoundingClientRect();gaze(b.left+b.width/2,b.top+b.height/2)}
  }
  document.addEventListener('pointermove',point)
  document.addEventListener('focusin',field)
  document.addEventListener('focusout',field)
  return ()=>{observer.disconnect();timers.current.forEach(clearTimeout);document.removeEventListener('pointermove',point);document.removeEventListener('focusin',field);document.removeEventListener('focusout',field)}
 },[celebrate])
 function escape(i){
  if(running[i]||celebrate)return
  const free=[0,1,2,3].map(n=>n+(slots[i]>=4?4:0)).filter(n=>!slots.includes(n))
  const target=free[Math.floor(Math.random()*free.length)]
  move(prev=>prev.map((n,j)=>i===j?target:n))
  run(prev=>prev.map((v,j)=>i===j||v))
  timers.current[i]=setTimeout(()=>run(prev=>prev.map((v,j)=>j===i?false:v)),630)
 }
 return <div className="hf-layer" ref={layer}><style>{css}</style>{layout&&friends.map((name,i)=>{
  const {w,h,side,room,size}=layout,n=slots[i],t=.16+(n%4)*.226
  const edge=n<4?room/2:(side?w:h)-room/2
  const hidden=focus==='password',sad=!!error&&!focus&&!running[i],startled=running[i]&&i===1
  const mood=celebrate?'yay':running[i]?motions[i]:sad?'oops':''
  const y=i===1?55:45
  return <button type="button" key={name} aria-label={name+' · mudar de lugar'} disabled={celebrate} className={'hf-pal hf-'+mood}
   style={{width:size,height:size,left:(side?edge:w*t)-size/2,top:(side?h*t:edge)-size/2}}
   onClick={()=>escape(i)}>
   <svg viewBox="0 0 100 100" aria-hidden="true" style={{animationDelay:mood?'0s':-i*1.15+'s'}}>
    <defs><linearGradient id={'friend-'+i} x2=".5" y2="1">
     <stop stopColor={i===1?'#fff':'var(--nx-light)'}/><stop offset="1" stopColor={i===2?'var(--nx-hover)':'var(--nx-shine)'}/>
    </linearGradient></defs>
    <g fill={'url(#friend-'+i+')'} stroke="var(--nx-light)" strokeWidth="1.6">
     {i===0?<circle cx="50" cy="50" r="42"/>:i===1?<path d="M42 13Q50 0 58 13L94 76Q100 89 85 89H15Q0 89 6 76Z"/>:<rect x="10" y="10" width="80" height="80" rx="17"/>}
    </g>
    <g transform={'translate(50 '+y+')'} stroke="#102722" strokeWidth="3.5" strokeLinecap="round" fill="none">
     <g className="hf-blink" style={{animationDelay:-i*1.47+'s'}}>
      {[-13,13].map(x=><g key={x} transform={'translate('+x+' 0)'}>
       {celebrate||hidden?<path d={hidden?'M-6 0Q0 6 6 0':'M-6 1Q0 -8 6 1'}/>:<>
        <ellipse rx={startled?12:10} ry={startled?15:12} fill="white" stroke="none"/>
        <g className="hf-eyes"><circle r={startled?3:5.8} fill="#102722" stroke="none"/><circle cx="1" cy="-2" r="1.5" fill="white" stroke="none"/></g>
       </>}
      </g>)}
     </g>
     {i===2&&!hidden&&!celebrate&&<path d="M-21 -13L-6 -8M6 -8L21 -13"/>}
     {startled?<ellipse cy="20" rx="4" ry="5" fill="#102722"/>:<path d={celebrate?'M-10 16Q0 34 10 16Z':sad?'M-7 22Q0 13 7 22':i===2?'M-6 18H6':'M-6 17Q0 24 6 17'}/>}
     {hidden&&[-1,1].map(d=><rect key={d} x={d*15-13} y="-10" width="26" height="23" rx="10" fill="var(--nx-light)" strokeWidth="1.5"/>)}
    </g>
   </svg>
  </button>
 })}</div>
}
