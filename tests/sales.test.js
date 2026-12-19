import test from 'node:test'
import assert from 'node:assert/strict'
import {sales,csv} from '../src/sales.js'
test('channel totals and inclusive date range',()=>{
  const all=sales(14,0)
  assert.equal(all.length,14)
  assert.deepEqual(sales(7,0),all.slice(7))
  all.forEach((r,i)=>assert.equal(r.amount,sales(14,1)[i].amount+sales(14,2)[i].amount))
  assert.equal(csv(sales(7,2)).split('\r\n').at(-1),'14;23000')
})
