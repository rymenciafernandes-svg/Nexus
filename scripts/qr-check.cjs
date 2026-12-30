const fs=require('fs'),React=require('react'),{QRCodeSVG}=require('qrcode.react')
const id='c729f050-492a-4b65-bc16-a02e77fc96b3'
const r={id,number:1,kind:'retirada',supplier:'Teste',operator_name:'Teste',statement:'Teste',signer:'Teste',created_at:new Date(),items:[{product:'Item',qty:2,cost:5,reason:'Teste'}]}
const useState=x=>[x===undefined?r:x,()=>{}],useRef=()=>({}),useEffect=()=>{}
const src=fs.readFileSync('src/components/stock/ReceiptDialog.jsx','utf8').split('const money=')[1].split('export default function')[0]
const element=eval(require('next/dist/build/swc').transformSync('const money='+src+'\nReceipt({id})',{jsc:{target:'es2020',parser:{syntax:'ecmascript',jsx:true}}}).code)
const html=require('react-dom/server').renderToStaticMarkup(element)
module.exports=async page=>{
 await page.setContent('<div id="scan"></div>'+html)
 const svg=await page.locator('svg').first().screenshot()
 await page.addScriptTag({path:require('path').resolve('node_modules/html5-qrcode/html5-qrcode.min.js')})
 const url=await page.evaluate(async b=>new Html5Qrcode('scan').scanFile(new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],'qr.png',{type:'image/png'}),false),svg.toString('base64'))
 if(url!=='https://hydraprojet.vercel.app/?comprovante='+id)throw Error('QR incorreto')
 console.log('QR validado',html.includes('10,00'))
}