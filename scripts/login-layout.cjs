// Render the login branch with local styles and inert controls.
module.exports=async function(page,babel){
 const fs=require('node:fs')
 const css=await require('postcss')([require('tailwindcss')()]).process(fs.readFileSync('src/styles/globals.css','utf8'),{from:'src/styles/globals.css'})
 const source=fs.readFileSync('src/pages/index.js','utf8')
 const login=source.split('if(recoveryMode||!session)return ')[1].split('const renderApp=')[0]
 const code=babel.transformSync('function Login(){return '+login+'}',{configFile:false,babelrc:false,presets:[[require('next/dist/compiled/babel/preset-react'),{runtime:'classic'}]]}).code
 await page.setContent('<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="login"></div>')
 await page.addStyleTag({content:css.css})
 await page.addScriptTag({content:`(()=>{
 const Package=()=>null,LockKeyhole=Package,login=Package,email='',password='',error='',authenticating=false,forgot=false,recoveryMode=''
 ${code}
 ReactDOM.createRoot(document.getElementById('login')).render(React.createElement(Login))
 })()`})
 await page.getByText('Esqueci minha senha').waitFor()
 for(const [width,height] of [[1365,626],[1280,600],[390,844]]){
  await page.setViewportSize({width,height})
  const size=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.querySelector('form').parentElement.offsetHeight])
  console.log('Login HYDRA',width,height,size)
  if(size[0]>width||size[1]>height)throw Error('Rolagem no login '+width)
 }
}
