// Locate the printed rules, independently of margins above and below the paper.
// Input is a 720px-wide luminance image. Slopes describe dy / dx.
function locateQualityGrid(gray,h,scan=false){
 if(h<510||h>1800)return null
 const score=new Float32Array(h),slope=new Float32Array(h)
 const edge=new Uint8Array(gray.length)
 for(let i=2160;i<gray.length-2160;i++)
 edge[i]=Math.max(0,Math.min(50,Math.min(gray[i-2160],gray[i+2160])-gray[i]))
 const offsets=new Int32Array(117)
 for(let k=-55;k<=55;k++){
 for(let i=0;i<117;i++)offsets[i]=125+i*4+720*Math.round((i*4-235)*k/500)
 for(let y=30;y<h-30;y++){
 let s=0
 for(let j=0;j<117;j++)s+=edge[y*720+offsets[j]]
 if(s>score[y]){score[y]=s;slope[y]=k/500}
 }
 }
 const peaks=[]
 for(let y=34;y<h-34;y++)if(score[y]>117*8&&score[y]===Math.max(...score.subarray(y-4,y+5)))peaks.push(y)
 let best=0,grid=null
 for(const top of peaks)for(const mid of peaks){
 const step=(mid-top)/2
 if(step<16||step>(scan?45:39)||Math.abs(slope[mid]-slope[top])>.023)continue
 for(const last of peaks){
 if(Math.abs(last-mid-step)>step*.17||Math.abs(slope[last]-slope[mid])>.022)continue
 const footer=peaks.filter(y=>y>last+step*(scan?13.3:16)&&y<last+step*20&&Math.abs(slope[y]-slope[mid])<.085).sort((a,b)=>score[b]-score[a])[0]
 if(!footer)continue
 if(scan&&(last>h*.55||footer<h*.62||Math.min(score[top],score[mid],score[last],score[footer])<117*16))continue
 const points=score[top]+score[mid]+score[last]+score[footer]
 if(points>best){
 best=points
 grid={top,mid,last,footer,tilt:slope[mid],footTilt:slope[footer],scale:(footer-last)/475,score:points}
 }
 }
 }
 return grid
}
if(typeof module!=='undefined')module.exports=locateQualityGrid

// Use the four printed lines as reference points instead of fixed photo coordinates.
function qualityRegions(img,scan=false){
 const preview=document.createElement('canvas')
 const h=Math.round(img.height*720/img.width)
 if(h<510||h>1800)return
 preview.width=720;preview.height=h
 const ctx=preview.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(img,0,0,720,h)
 const px=ctx.getImageData(0,0,720,h).data
 const gray=new Uint8Array(720*h)
 for(let i=0;i<gray.length;i++)gray[i]=(px[i*4]*3+px[i*4+1]*6+px[i*4+2])/10
 let g=locateQualityGrid(gray,h,scan)
 if(scan){
 const other=locateQualityGrid(gray.reverse(),h,true)
 if(other&&(!g||other.score>g.score)){
 const upright=document.createElement('canvas')
 upright.width=img.width;upright.height=img.height
 const t=upright.getContext('2d',{willReadFrequently:true})
 t.setTransform(-1,0,0,-1,img.width,img.height)
 t.drawImage(img,0,0)
 img=upright
 g=other
 }
 }
 if(!g)return
 function strip(x,y,w,height,z=4,tilt=g.tilt,color=false){
 const c=document.createElement('canvas')
 c.width=w*z;c.height=height*z
 const t=c.getContext('2d',{willReadFrequently:true}),k=720*z/img.width
 t.imageSmoothingQuality=height===28?'low':'high'
 t.setTransform(k,-tilt*k,0,k,-x*z,(360*tilt-y)*z)
 t.drawImage(img,0,0)
 if(color)return c
 const pixels=t.getImageData(0,0,c.width,c.height),d=pixels.data,hist=new Uint32Array(256)
 for(let i=0;i<d.length;i+=4){d[i]=Math.round(.3*d[i]+.6*d[i+1]+.1*d[i+2]);hist[d[i]]++}
 const q=f=>{let n=f*d.length/4;return hist.findIndex(v=>(n-=v)<=0)}
 const lo=q(.01),range=Math.max(1,q(.99)-lo)
 for(let i=0;i<d.length;i+=4)d[i]=d[i+1]=d[i+2]=(d[i]-lo)*255/range
 t.putImageData(pixels,0,0)
 return c
 }

 if(scan&&g.mid-g.top>65){
 const hand=strip(130,g.top-71,450,38,4,g.tilt,true)
 return {strip,g,scan:true,hand,
 header:strip(6,g.top-164,688,185,2),
 name:strip(195,g.top-21,355,20,3),
 date:strip(8,g.footer+2,210,18,4,g.footTilt),
 table:strip(1,g.mid-2,643,Math.round(9*(g.last-g.mid)),2)}
 }
 return {
 strip,g,
 header:strip(48,g.top-119,615,164,2),
 name:strip(223,g.top-15,310,14),
 hand:strip(168,g.top-49,407,28),
 date:strip(19,g.footer+2,180,17,5,g.footTilt),
 table:strip(47,g.mid-2,579,Math.round(265*g.scale),3)
 }
}
function numberRegions(c,scan=false){
 const {width:w,height:h}=c
 const t=c.getContext('2d'),d=t.getImageData(0,0,w,h).data
 const groups=[]
 for(let x=0;x<w;x++){
 let n=0
 for(let y=0;y<h;y++)if(d[(y*w+x)*4]<95)n++
 if(n<4)continue
 const last=groups.at(-1)
 if(!last||x-last.end>h*.32)groups.push({start:x,end:x})
 else last.end=x
 }
 return groups.filter(g=>g.end-g.start>(scan?.56:.76)*h&&g.end-g.start<1.75*h).slice(-2).map(g=>{
 const out=document.createElement('canvas')
 out.width=g.end-g.start+57;out.height=h+56
 const ctx=out.getContext('2d')
 ctx.fillStyle='white';ctx.fillRect(0,0,out.width,out.height)
 ctx.drawImage(c,g.start,0,out.width-56,h,28,28,out.width-56,h)
 return out
 })
}

// On Vibra forms "Resultado" is the last heading before "Método".
// Locate its left edge on the page and project the ink in that column
// to get row centers, even if the label column curves away on a folded sheet.
function resultColumn({strip,g}){
 const z=3, left=355, head=strip(left,g.mid+3,145,Math.round(12*g.scale),z)
 function bands(c,vertical,min,gap){
 const {width:w,height:h}=c,d=c.getContext('2d').getImageData(0,0,w,h).data
 const out=[]
 for(let i=0;i<(vertical?w:h);i++){
 let n=0
 for(let j=0;j<(vertical?h:w);j++)if(d[4*(vertical?j*w+i:i*w+j)]<112)n++
 if(n<min)continue
 if(!out.length||i-out.at(-1)[1]>gap*z)out.push([i,i])
 else out.at(-1)[1]=i
 }
 return out.map(([a,b])=>[Math.round(a/z),Math.round((b-a+1)/z)])
 }
 const headings=bands(head,true,3,6)
 const title=headings.filter(([x,w])=>x>=17&&w>=27*g.scale&&w<=51*g.scale).at(-1)
 if(!title)return
 const x=left+title[0],y=g.last+4
 const body=strip(x-6,y,56,Math.round(252*g.scale),z)
 const rows=bands(body,false,7,3).filter(([,h])=>h>=3&&h<=16).map(([a,h])=>Math.round(y+a+h/2))
 return {x,rows}
}
