const {execFileSync}=require('node:child_process')
const fs=require('node:fs')
const path=require('node:path')
const base=path.resolve('node_modules/.quality-deps')
fs.mkdirSync(base,{recursive:true})
execFileSync('npm',['install','--prefix',base,'--ignore-scripts','--no-save','--no-audit','--no-fund','--omit=optional','--legacy-peer-deps','tesseract.js@5.1.1','@tesseract.js-data/por@1.0.0','pdfjs-dist@3.11.174'],{stdio:'inherit'})
const out='public/quality-assets'
fs.mkdirSync(out,{recursive:true})
const copy=(src,dest=path.basename(src))=>fs.copyFileSync(path.join(base,'node_modules',src),path.join(out,dest))
for(const name of ['worker.min.js','tesseract.min.js'])copy('tesseract.js/dist/'+name)
for(const name of ['pdf.min.js','pdf.worker.min.js'])copy('pdfjs-dist/build/'+name)
for(const name of ['tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm.js'])copy('tesseract.js-core/'+name)
const lang='@tesseract.js-data/por/'
const dir=fs.readdirSync(path.join(base,'node_modules',lang)).find(n=>n.includes('best_int'))||'4.0.0'
copy(lang+dir+'/por.traineddata.gz')
console.log('Nexus OCR assets ready',fs.readdirSync(out))
