// Browser integration against a local Supabase Auth fixture. No outgoing mail.
module.exports=async function(page,babel){
 const fs=require('node:fs'),assert=require('node:assert/strict')
 const origin=new URL(page.url()).origin
 const user={id:'fixture',email:'user@example.org',aud:'authenticated',app_metadata:{},user_metadata:{}}
 const calls=[]
 await page.route('**/auth/v1/**',async r=>{
  const req=r.request(),url=new URL(req.url())
  calls.push([req.method(),url.pathname,url.searchParams.get('redirect_to')])
  await r.fulfill({json:url.pathname.endsWith('/user')?user:{}})
 })
 const client=fs.readFileSync('src/lib/supabase.js','utf8').replace(/^import .*$/m,'const {createClient}=window.supabase;').replaceAll('export const','const').replace('process.env.NEXT_PUBLIC_SUPABASE_URL','location.origin').replace('process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY',"'fixture'")
 const form=babel.transformSync(fs.readFileSync('src/components/PasswordRecovery.jsx','utf8').replace(/^import .*$/gm,'').replace('export default function','function'),{configFile:false,babelrc:false,presets:[[require('next/dist/compiled/babel/preset-react'),{runtime:'classic'}]]}).code
 async function mount(hash){
  await page.goto(origin+'/?case='+Math.random()+hash)
  for(const path of ['react/umd/react.production.min.js','react-dom/umd/react-dom.production.min.js','@supabase/supabase-js/dist/umd/supabase.js'])await page.addScriptTag({path:'node_modules/'+path})
  await page.addScriptTag({content:'(async()=>{const {useState}=React;'+client+'\n'+form+'\nconst {data}=await supabase.auth.getSession();ReactDOM.createRoot(document.body).render(React.createElement(PasswordRecovery,{mode:recoveryMode||"request",email:"user@example.org",account:data.session?.user?.email}))})()'})
 }
 page.setDefaultTimeout(5000)
 await mount('')
 await page.getByText('Enviar link de recuperação').click()
 await page.getByText('Confira seu e-mail').waitFor()
 assert.ok(calls.some(([m,p,u])=>m==='POST'&&p.endsWith('/recover')&&u==='https://hydraprojet.vercel.app/'))
 await mount('#error=access_denied&error_code=otp_expired')
 await page.getByText('Link inválido ou expirado').waitFor()
 await mount('#access_token=fixture&refresh_token=fixture&expires_in=3600&token_type=bearer&type=recovery')
 const inputs=page.locator('input')
 await inputs.first().fill('test-password-1')
 await inputs.last().fill('test-password-2')
 await page.getByText('Salvar nova senha').click()
 await page.getByRole('alert').waitFor()
 assert.ok(!calls.some(([m])=>m==='PUT'))
 await inputs.last().fill('test-password-1')
 await page.getByText('Salvar nova senha').click()
 await page.getByText('Senha atualizada').waitFor()
 assert.ok(calls.some(([m,p])=>m==='PUT'&&p.endsWith('/user')))
 console.log('Recuperação HYDRA validada com Auth simulado')
}
