import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
const html=readFileSync('index.html','utf8')
test('catalog includes all archive demos and lab entries',()=>{
 const old=readFileSync('src/archive.html','utf8')
 const links=[...old.matchAll(/class="(?:shot|lab-card)" href="([^"]+)"/g)]
 assert.equal(links.length,22)
 for(const [,url] of links) assert.ok(html.includes('href="'+url.replace('https://chop-prog.github.io','')+'"'),url)
 assert.equal(html.match(/<li data-cat/g).length,36)
})
test('local catalog assets and case links exist',()=>{
 for(const [,path] of html.matchAll(/src="([^"]+)"/g)) assert.ok(path.startsWith("data:image/webp;") || existsSync(path.split("?")[0]),path)
 for(const [,id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes('id="'+id+'"'),id)
})


