// Render the login branch with local styles and inert controls.
module.exports=async function(page,babel){
 const fs=require('node:fs')
 const css=await require('postcss')([require('tailwindcss')()]).process(fs.readFileSync('src/styles/globals.css','utf8'),{from:'src/styles/globals.css'})
 const source=fs.readFileSync('src/pages/index.js','utf8')
 const login=source.split('if(recoveryMode||!session||authenticating)return ')[1].split('const renderApp=')[0]
 const pals=fs.readFileSync('src/components/LoginFriends.jsx','utf8').replace(/^import .*$/gm,'').replace('export default function','function')
 const code=babel.transformSync(pals+'\nfunction Login(){return '+login+'}',{configFile:false,babelrc:false,presets:[[require('next/dist/compiled/babel/preset-react'),{runtime:'classic'}]]}).code
 await page.setContent('<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="login"></div>')
 await page.addStyleTag({content:css.css})
 await page.addScriptTag({content:`(()=>{
 const {useState,useEffect,useRef}=React
 const Package=()=>null,LockKeyhole=Package,login=Package,email='',password='',error='',rejected=false,passwordField=null,authenticating=false,forgot=false,recoveryMode=''
 ${code}
 ReactDOM.createRoot(document.getElementById('login')).render(React.createElement(Login))
 })()`})
 await page.getByText('Esqueci minha senha').waitFor()
 for(const [width,height] of [[1365,626],[1280,600],[390,844]]){
  await page.setViewportSize({width,height})
  await page.waitForFunction(()=>document.querySelectorAll('.hf-pal').length===3)
  await page.waitForTimeout(680)
  const safe=()=>page.evaluate(()=>{
   const card=document.querySelector('.hf-layer').nextElementSibling.getBoundingClientRect()
   return [...document.querySelectorAll('.hf-pal')].every(el=>{
    const b=el.getBoundingClientRect()
    return b.right<=card.left||b.left>=card.right||b.bottom<=card.top||b.top>=card.bottom
   })
  })
  if(!await safe())throw Error('Personagem sobre o login')
  const pal=page.locator('.hf-pal').first()
  const before=await pal.boundingBox()
  await pal.click({timeout:3000})
  await page.waitForTimeout(700)
  const after=await pal.boundingBox()
  if(!await safe()||(before.x===after.x&&before.y===after.y))throw Error('Movimento do personagem')
  await page.locator('input[type=password]').focus()
  await page.waitForSelector('.hf-layer[data-focus=password] rect[rx="10"]',{timeout:3000})
  const size=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.querySelector('form').parentElement.offsetHeight])
  console.log('Login HYDRA',width,height,size)
  if(size[0]>width||size[1]>height)throw Error('Rolagem no login '+width)
 }
}
