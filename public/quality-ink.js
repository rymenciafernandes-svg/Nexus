// Handwritten numeric fields on the Vibra tank line. Geometry is relative
// to the deskewed band. Templates are pen strokes in a 10 x 10 square.
const qualityInk=(()=>{
 const strokes=[
 ['50 21 04 07 29 59 88 96 92 70 50'],
 ['40 64 88 09','10 46 59 09','10 59','30 59','05 40 59 09 99'],
 ['03 21 60 91 94 76 09 99','03 20 60 92 96 79 39 06 37 99'],
 ['00 80 94 54 85 98 59 09','02 20 70 92 54 95 98 69 19'],
 ['50 22 07 25 75 83 99','70 03 76 84 99','60 04 97 82 99','60 05 95 80 89','60 13 05 97 85 99'],
 ['70 20 03 05 94 98 59','90 30 12 04 25 64 94 97 69 19','90 00 04 64 95 98 69 09'],
 ['81 50 13 06 28 59 98 95 74 44 06'],
 ['00 30 62 84 89 87 45 95','00 40 72 95 98','00 90 39','00 80 49 34 85'],
 ['50 12 13 85 98 69 19 06 83 81 50'],
 ['94 64 24 02 30 70 92 88 69 29']
 ]
 const size=12
 const templates=strokes.flatMap((list,digit)=>list.map(path=>{
 const points=path.split(' ').map(s=>[Number(s[0])/9,Number(s[1])/9])
 const pattern=[]
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
 const x=i/(size-1),y=j/(size-1)
 let distance=2
 for(let k=1;k<points.length;k++){
 const [a,b]=points[k-1],dx=points[k][0]-a,dy=points[k][1]-b
 const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)))
 distance=Math.min(distance,(x-a-t*dx)**2+(y-b-t*dy)**2)
 }
 pattern.push(Math.exp(-distance*26))
 }
 return {digit,pattern,norm:Math.sqrt(pattern.reduce((s,x)=>s+x*x,0))}
 }))
 function decode(data,w,h,threshold){
 const step=h/112,cols=new Uint16Array(w)
 const top=Math.round(.21*h),bottom=Math.floor(.85*h)
 for(let y=top;y<bottom;y++)for(let x=0;x<w;x++)if(data[y*w+x]<threshold)cols[x]++
 const groups=[]
 for(let x=0;x<w;x++){
 if(cols[x]<3*step)continue
 const prev=groups.at(-1)
 if(!prev||x-prev.r>8*step)groups.push({l:x,r:x})
 else prev.r=x
 }
 const width=g=>(g.r-g.l+1)/step
 const runs=groups.filter(g=>width(g)>=8)
 const circle=runs.find((g,i)=>i>0&&g.l>w*.43&&g.l<w*.77&&width(g)>=51&&width(g)<=106&&g.l-runs[i-1].r>h*.8&&runs[i+1]&&runs[i+1].l-g.r>h*.14)
 if(!circle)return {}
 const before=runs.filter(g=>g.r<circle.l&&g.l>circle.l-6.05*h)
 const after=runs.filter(g=>g.l>circle.r&&g.r<circle.r+4.1*h)
 function classify(l,r){
 const ys=new Uint16Array(h)
 for(let y=top;y<bottom;y++)for(let x=l;x<=r;x++)if(data[y*w+x]<threshold)ys[y]++
 const count=ys.reduce((s,v)=>s+v,0)
 if(count<90*step*step)return null
 let y0=top,y1=bottom-1,n=0
 while(n+ys[y0]<count*.02)n+=ys[y0++]
 n=0
 while(n+ys[y1]<count*.02)n+=ys[y1--]
 const height=(y1-y0+1)/step,span=(r-l+1)/step
 if(height<21||height>72||span>82)return null
 if(span/height<.51)return {digit:'1',score:.9}
 const shape=new Float32Array(size*size)
 for(let y=y0;y<=y1;y++)for(let x=l;x<=r;x++){
 const val=Math.max(0,threshold+15-data[y*w+x])
 if(!val)continue
 const i=Math.round((size-1)*(x-l)/(r-l)),j=Math.round((size-1)*(y-y0)/(y1-y0))
 shape[j*size+i]+=val
 }
 // Stroke density varies with pen pressure and JPEG compression.
 for(let i=0;i<shape.length;i++)shape[i]=Math.min(1,Math.sqrt(shape[i]/210))
 function ink(x,y,x2,y2){
 let sum=0
 for(let j=y;j<y2;j++)for(let i=x;i<x2;i++)sum+=shape[j*size+i]
 return sum
 }
 if(span/height<1&&ink(0,0,3,7)<2&&ink(0,8,5,12)>4&&ink(7,6,12,11)>5)return {digit:'1',score:.85}
 if(ink(0,2,5,5)>4&&ink(8,2,12,6)>6&&ink(8,7,12,10)>4&&ink(6,0,10,2)<3&&ink(3,5,7,8)>2&&ink(4,8,7,10)<2)return {digit:'4',score:.8}
 if(ink(0,3,4,6)<1.5&&ink(0,6,4,10)>6&&ink(3,7,8,9)>3&&ink(9,2,12,6)>5)return {digit:'2',score:.85}
 if(ink(4,4,7,8)<1.8&&ink(0,1,4,5)>2&&ink(0,7,4,11)>2&&ink(3,0,8,3)>4&&ink(3,9,8,12)>4&&ink(9,4,12,8)>4)return {digit:'0',score:.86}
 const norm=Math.sqrt(shape.reduce((s,x)=>s+x*x,0))
 let best={digit:'',score:0}
 for(const {digit,pattern,norm:t} of templates){
 let dot=0
 for(let i=0;i<shape.length;i++)dot+=shape[i]*pattern[i]
 const score=dot/(norm*t)
 if(score>best.score)best={digit:String(digit),score}
 }
 return best
 }
 function readRuns(list){
 let digits=''
 for(const g of list){
 if(width(g)<9)continue
 const parts=Math.max(1,Math.round(width(g)/49))
 for(let i=0;i<parts;i++){
 const l=g.l+Math.round(i*(g.r-g.l+1)/parts)
 const r=g.l+Math.round((i+1)*(g.r-g.l+1)/parts)-1
 const found=classify(l,r)
 if(!found||found.score<.43)return ''
 digits+=found.digit
 }
 }
 return digits
 }
 const nf=readRuns(before),q=readRuns(after)
 return {nf,q}
 }
 function recognize(c){
 const {width:w,height:h}=c
 const rgba=c.getContext('2d').getImageData(0,0,w,h).data
 const data=new Uint8Array(w*h)
 for(let i=0;i<data.length;i++)data[i]=rgba[4*i]
 const readings=[136,138,140,142,144,146,148,150,152,154,156].map(t=>decode(data,w,h,t))
 function vote(k,re){
 const vals=readings.map(v=>v[k]).filter(v=>v&&re.test(v))
 return vals.find(v=>vals.filter(x=>x===v).length>readings.length/2)||''
 }
 return {nf:vote('nf',/^[1-9]\d{3,8}$/),q:vote('q',/^[1-9]\d{2,4}$/)}
 }
 return {recognize,decode}
})()
if(typeof module!=='undefined')module.exports=qualityInk
