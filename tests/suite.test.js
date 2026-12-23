import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'

test('five featured pages, navigation and compiled assets are shipped',()=>{
 const html=readFileSync('index.html','utf8')
 const links=[...html.matchAll(/class="feature" href="([^"]+)"/g)].map(m=>m[1])
 assert.equal(new Set(links).size,5)
 for(const path of links){
   const page=readFileSync(path,'utf8')
   assert.match(page,/data-live="no"/)
   for(const [,asset] of page.split("<script>")[0].matchAll(/(?:src|href)="([^"]+)"/g))assert.ok(existsSync('src/apps/'+asset),asset)
   assert.ok(html.includes('class="item" href="'+path+'"'))
 }
})
test('visual row numbers remain sequential',()=>{
 const html=readFileSync('index.html','utf8')
 assert.deepEqual([...html.matchAll(/<small>(\d\d)<\/small>/g)].map(m=>Number(m[1])),Array.from({length:36},(_,i)=>i+1))
})

