import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse} from './loterias.js'
import {tails,evaluateMethods} from './methods.js?v=7'
const rows=parse(readFileSync('historico.txt','utf8'))
const c={seed:42,tests:500,size:9,window:100,steps:15,custom:[1,.5],values:[1000,50000,10000000]}
test('exact fair-draw distribution',()=>{
  for(const n of [6,9,20]){
    const t=tails(100,n)
    assert.ok(Math.abs(t.slice(1).reduce((s,x)=>s+x,0)-10*n)<1e-8)
    assert.ok(t.every((v,i)=>!i||v<=t[i-1]))
  }
  assert.ok(Math.abs(tails(1,6)[6]-1/50063860)<1e-15)
})
test('six methods, five blocks and repeated simulated games',()=>{
  const result=evaluateMethods(rows,c)
  console.log(result.fallback,result.real.map((r,i)=>[r.avg,r.above,r.adjusted,result.sim[i].avg,result.sim[i].distinct]))
  for(const [group,total] of [[result.real,c.tests],[result.sim,10000]]){
    assert.equal(group.length,6)
    for(const b of group){
      assert.equal(b.blocks.reduce((s,x)=>s+x),b.hits)
      assert.ok(b.distinct>total/2)
      assert.equal(b.avg,b.hits/total)
      assert.ok(Number.isFinite(b.net))
    }
  }
})
test('future results do not affect fitted models or prior blocks',()=>{
  const x=evaluateMethods(rows,c,50)
  const y=evaluateMethods([...rows.slice(0,-100),...rows.slice(-100).reverse()],c,50)
  for(const k of ['fit','automatic','fallback'])assert.deepEqual(x[k],y[k])
  x.real.forEach((b,i)=>assert.deepEqual(b.blocks.slice(0,4),y.real[i].blocks.slice(0,4)))
  assert.deepEqual(x,evaluateMethods(rows,c,50))
})
