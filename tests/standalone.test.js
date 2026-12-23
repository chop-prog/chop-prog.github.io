import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('all homepage previews are embedded WebP files',()=>{
 const html=readFileSync('index.html','utf8')
 const images=[...html.matchAll(/<img [^>]*src="([^"]+)"/g)]
 assert.equal(images.length,34)
 for(const [,url] of images){
  assert.ok(url.startsWith('data:image/webp;base64,'))
  const buf=Buffer.from(url.split(',')[1],'base64')
  assert.equal(buf.toString('ascii',8,12),'WEBP')
  assert.equal(buf.readUInt32LE(4)+8,buf.length)
 }
 assert.ok(Buffer.byteLength(html)<450000)
})
test('homepage, lab and five app pages work without external scripts or CSS',()=>{
 const html=readFileSync('index.html','utf8')
 const pages=[...html.matchAll(/class="item" href="((?:lab|src\/apps)\/[^"]+)"/g)]
 assert.equal(pages.length,11)
 for(const file of ['index.html',...pages.map(([,link])=>link.endsWith('/')?link+'index.html':link)]){
   const src=readFileSync(file,'utf8')
   assert.doesNotMatch(src,/<script[^>]+\bsrc=|<link[^>]+stylesheet/i,file)
   assert.match(src,/<script>/,file)
 }
})
