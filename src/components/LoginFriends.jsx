import {useEffect,useRef,useState} from 'react'

const friends=['Gato robô','Disco voador','Coelho piloto']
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

function FacetedBackdrop(){
 const canvas=useRef(null)
 useEffect(()=>{
  const el=canvas.current,ctx=el.getContext('2d',{alpha:false})
  if(!ctx)return
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
  let w,h,step,points,faces,frame=0,last=0,x=0,y=0,tx=0,ty=0,depth=0,target=0
  function resize(){
   w=el.clientWidth;h=el.clientHeight
   const scale=Math.min(1.5,window.devicePixelRatio||1)
   el.width=Math.round(w*scale);el.height=Math.round(h*scale)
   ctx.setTransform(scale,0,0,scale,0,0)
   step=Math.max(60,Math.min(110,w/13))
   const cols=Math.ceil(w/step)+5,rows=Math.ceil(h/step)+5
   let seed=713
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   points=[];faces=[]
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a={u:(i-2+.43*(j%2)+.6*(rand()-.5))*step,v:(j-2+.56*(rand()-.5))*step}
    points.push(a)
    if(!i||!j)continue
    const b=points.at(-2),c=points.at(-cols-1),d=points.at(-cols-2)
    const face=(p,q,r)=>faces.push([p,q,r,rand()*16])
    if(Math.hypot(a.u-d.u,a.v-d.v)<Math.hypot(b.u-c.u,b.v-c.v)){face(d,c,a);face(d,a,b)}
    else{face(d,c,b);face(b,c,a)}
   }
   draw()
  }
  function draw(){
   const radius=step*1.85
   ctx.fillStyle='#101010';ctx.fillRect(0,0,w,h)
   for(const p of points){
    const dx=p.u-x,dy=p.v-y
    p.z=depth*Math.exp(-(dx*dx+dy*dy)/(radius*radius))
    p.x=p.u-dx*p.z*.48;p.y=p.v-dy*p.z*.48+step*.21*p.z
   }
   for(const [a,b,c,tone] of faces){
    const z=(a.z+b.z+c.z)/3
    const light=16+tone-18*z+68*(c.z-a.z)+30*(b.z-a.z)
    const grey=n=>'rgb('+n+','+n+','+n+')'
    const shade=ctx.createLinearGradient(a.x,a.y,c.x,c.y)
    shade.addColorStop(0,grey(Math.max(3,light-13)))
    shade.addColorStop(1,grey(Math.max(6,light+12)))
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.closePath()
    ctx.fillStyle=shade;ctx.fill()
    ctx.lineWidth=.65;ctx.strokeStyle='rgba(230,234,240,'+(.18+.25*z)+')';ctx.stroke()
   }
  }
  function tick(now){
   frame=0
   const dt=Math.min(60,now-last);last=now
   const ease=1-Math.exp(-dt/65)
   x+=(tx-x)*ease;y+=(ty-y)*ease
   depth+=(target-depth)*(1-Math.exp(-dt/(target?80:140)))
   if(Math.abs(depth-target)<.003)depth=target
   draw()
   if(depth!==target||(target&&Math.hypot(x-tx,y-ty)>.3))wake()
  }
  function wake(){if(!frame)frame=requestAnimationFrame(tick)}
  function release(){target=0;if(depth||frame)wake()}
  function follow(e){
   if(e.target.closest?.(".hf-pal")||reduced.matches||el.parentElement.nextElementSibling?.contains(e.target))return release()
   const rect=el.getBoundingClientRect()
   tx=e.clientX-rect.left;ty=e.clientY-rect.top
   if(!depth){x=tx;y=ty}
   target=1;wake()
  }
  const ro=new ResizeObserver(resize);ro.observe(el)
  const events=[[window,'pointermove',follow],[window,'pointerdown',follow],[document.documentElement,'pointerleave',release],[window,'pointercancel',release],[window,'pointerup',e=>{if(e.pointerType!=='mouse')release()}],[window,'blur',release],[reduced,'change',release]]
  events.forEach(([node,name,fn])=>node.addEventListener(name,fn,{passive:true}))
  return ()=>{ro.disconnect();cancelAnimationFrame(frame);events.forEach(([node,name,fn])=>node.removeEventListener(name,fn))}
 },[])
 return <canvas ref={canvas} aria-hidden="true" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}}/>
}

export default function LoginFriends({error,celebrate=false}){
 const layer=useRef(null),timers=useRef([])
 const [layout,setLayout]=useState(null),[slots,move]=useState([0,5,3]),[running,run]=useState([false,false,false]),[focus,look]=useState('')
 useEffect(()=>{
  const el=layer.current,card=el.nextElementSibling
  function measure(){
   const w=el.clientWidth,h=el.clientHeight
   const side=celebrate?w>660:card.offsetLeft>=84
   const room=celebrate?100:side?card.offsetLeft:card.offsetTop
   const size=Math.floor(Math.min(side?86:58,room*.64,(side?h:w)/5))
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
 return <div className="hf-layer" ref={layer}><style>{css}</style>{!celebrate&&<FacetedBackdrop/>}{layout&&friends.map((name,i)=>{
  const {w,h,side,room,size}=layout,n=slots[i],t=.16+(n%4)*.226
  const edge=n<4?room/2:(side?w:h)-room/2
  const hidden=focus==='password',sad=!!error&&!focus&&!running[i],startled=running[i]&&i===1
  const mood=celebrate?'yay':running[i]?motions[i]:sad?'oops':''
  const y=[54,47,63][i]
  const metal='url(#friend-'+i+')'
  return <button type="button" key={name+'-'+w+'-'+h+'-'+room} aria-label={name+' · mudar de lugar'} disabled={celebrate} className={'hf-pal hf-'+mood}
   style={{width:size,height:size,left:(side?edge:w*t)-size/2,top:(side?h*t:edge)-size/2}}
   onClick={()=>escape(i)}>
   <svg viewBox="0 0 100 100" aria-hidden="true" style={{animationDelay:mood?'0s':-i*1.15+'s'}}>
    <defs>
     <linearGradient id={'friend-'+i} x1=".25" y1="0" x2=".6" y2="1">
      <stop stopColor="#fff"/><stop offset=".38" stopColor="var(--nx-light)"/>
      <stop offset=".78" stopColor="#a6afbc"/><stop offset="1" stopColor="#56606e"/>
     </linearGradient>
     <linearGradient id={'glass-'+i} x2=".3" y2="1">
      <stop stopColor="#465161"/><stop offset=".5" stopColor="#151920"/><stop offset="1" stopColor="#040609"/>
     </linearGradient>
    </defs>
    <g fill={metal} stroke="#ffffffad" strokeWidth="1.2">
     {i===0?<><path d="M12 43L10 15Q10 5 19 10L39 24Q50 22 61 24L81 10Q90 5 90 15L88 43C107 103 -7 103 12 43Z"/>
      <path d="M17 17L30 27L18 33ZM83 17L70 27L82 33Z" fill="#303640"/>
      <path d="M12 55L3 51M12 62L3 65M88 55L97 51M88 62L97 65" strokeWidth="3"/></>:i===1?<><path d="M50 10V24" strokeWidth="3"/><circle cx="50" cy="9" r="5" fill="var(--nx-shine)"/>
      <ellipse cx="50" cy="69" rx="24" ry="14" fill="#393e49"/><ellipse cx="50" cy="82" rx="14" ry="3" fill="var(--nx-shine)"/>
      <path d="M15 58C15 7 85 7 85 58L96 64Q100 69 91 72Q50 83 9 72Q0 69 4 64Z"/>
      {[16,32,50,68,84].map(x=><circle key={x} cx={x} cy={70-Math.abs(x-50)*.12} r="2.6" fill="#121820"/>)}</>:<>
      {[0,1].map(k=><g key={k} transform={k?'translate(100 0) scale(-1 1)':''}>
       <rect x="22" y="3" width="18" height="46" rx="9" transform="rotate(-14 31 26)"/>
       <path d="M27 12L32 32" stroke="#343945" strokeWidth="7" strokeLinecap="round"/>
       <rect x="5" y="52" width="16" height="26" rx="7"/>
      </g>)}
      <rect x="12" y="33" width="76" height="60" rx="25"/></>}
    </g>
    <g transform={'translate(50 '+y+')'} strokeLinecap="round">
     <rect x={i===1?-29:-33} y="-21" width={i===1?58:66} height="38" rx="18" fill={'url(#glass-'+i+')'} stroke="#ffffff90"/>
     <path d="M-21 -14Q-17 -17 -9 -17" stroke="#ffffff70" strokeWidth="2" fill="none"/>
     <g className="hf-blink" style={{animationDelay:-i*1.47+'s'}}>
      <g className="hf-eyes" fill="var(--nx-light)" stroke="var(--nx-light)">
       {[-12,12].map(x=><g key={x} transform={'translate('+x+' -4)'}>
        {hidden||celebrate||sad?<path d={celebrate?'M-5 1Q0 -7 5 1':sad?'M-4 0L4 0':'M-5 0Q0 5 5 0'} strokeWidth="3" fill="none"/>:
         i===2?<path d="M-4 -3H4V1Q0 8 -4 1Z"/>:<ellipse rx={startled?6:3.4} ry={startled?8:6}/>}
       </g>)}
       {startled?<ellipse cy="7" rx="2" ry="3"/>:<path d={sad?'M-4 8Q0 3 4 8':i===0?'M-6 5Q-3 10 0 5Q3 10 6 5':i===2&&!celebrate?'M-3 6H3':'M-5 5Q0 11 5 5'} fill="none" strokeWidth="2.3"/>}
      </g>
     </g>
     {hidden&&[-1,1].map(d=><g key={d} transform={'translate('+d*15+' -3) rotate('+d*14+')'}>
      <rect x="-13" y="-11" width="26" height="24" rx="10" fill={metal} stroke="#fff"/>
      <path d="M-4 -9V-3M4 -9V-3" stroke="#545e70" strokeWidth="2"/>
     </g>)}
    </g>
   </svg>
  </button>
 })}</div>
}
