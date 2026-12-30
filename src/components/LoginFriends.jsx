import {useEffect,useRef} from 'react'

export default function LoginFriends(){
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
    ctx.lineWidth=.65;ctx.strokeStyle='rgba(230,234,240,'+(.13+.18*z)+')';ctx.stroke()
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
   if(reduced.matches||el.nextElementSibling?.contains(e.target))return release()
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
 return <canvas ref={canvas} className="hydra-facets" aria-hidden="true" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',filter:'brightness(.44)'}}/>
}

