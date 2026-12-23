import sharp from 'sharp'
import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../../',import.meta.url))
const read=path=>readFile(root+path,'utf8')
const write=(path,data)=>writeFile(root+path,data)
const script=code=>'<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>'
let html=await read('scripts/home.html')
for(const match of [...html.matchAll(/<img (loading="lazy" )?src="(assets\/[^"]+\.jpg)" alt="">/g)]){
 const [,thumb,src]=match
 const bytes=await sharp(root+src).resize({width:thumb?252:840,withoutEnlargement:true})
    .webp({quality:thumb?73:84}).toBuffer()
 html=html.replace(match[0],'<img data-source="'+src+'" src="data:image/webp;base64,'+bytes.toString('base64')+'" alt="">')
}
const css=await read('src/home.css')
html=html.replace(/<link rel="stylesheet" href="src\/home.css[^"]*">/,()=>'<style>'+css+'</style>')
const result=await build({absWorkingDir:root,stdin:{contents:
  'import "./src/catalog.js"; import "./src/pulse.js"; import "./src/cases.js"; import "./src/sim.js";',
  resolveDir:root},bundle:true,minify:true,write:false,target:'es2022'})
html=html.replace(/<script type="module" src="src\/catalog.js[\s\S]*?<\/html>/,()=>script(result.outputFiles[0].text)+'</html>')
await write('index.html',html)
const appCSS=await read('src/apps/app.css'),suite=await read('src/apps/suite.js')
const app=(await read('projects/studio/app.html'))
 .replace('<link rel="stylesheet" href="app.css">',()=>'<style>'+appCSS+'</style>')
 .replace('<script type="module" src="suite.js"></script>',()=>script(suite))
for(const name of ['bank','forge','shop','watch','desk'])await write('src/apps/'+name+'.html',app)
const shared=await read('lab/lab.js')
const original='<!-- shared:start -->'+script(shared)+'<!-- shared:end -->'
for(const name of ['attractor','crystal','flock','mandelbulb','mountains','wallpaper']){
 const path='lab/'+name+'/index.html'
 const raw=await read(path)
 const local=raw.replace(/<link [^>]*fonts\.googleapis\.com[^>]*>\s*/g,'')
 .replace(/<script src="\.\.\/lab\.js"><\/script>|<!-- shared:start -->[\s\S]*?<!-- shared:end -->/,()=>original)
 await write(path,local)
}
console.log('Standalone homepage:',html.length,'bytes')
