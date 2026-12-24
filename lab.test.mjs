import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {features,weights,ticket,random,correlation,backtest,evolve,monteCarlo} from './index.js'
import {parse,validate,sync} from './loterias.js'
const rows=parse(readFileSync('historico.txt','utf8'))
test('snapshot and malformed data',()=>{
  assert.equal(rows.length,2797)
  for(const s of ['010101010101','010203040561','123']) assert.throws(()=>parse(s))
})
test('weights and repeated seed',()=>{
  const f=features(rows.slice(-100))
  const w=weights(f,[0,1])
  assert.ok(Math.abs(w[rows.at(-1)[0]-1]-.1)<1e-12)
  const a=random(7),b=random(7)
  for(let i=0;i<1000;i++){
    const game=ticket(a,w)
    validate([game])
    assert.deepEqual(game,ticket(b,w))
  }
})
test('phi',()=>{
  assert.equal(correlation([[1,2],[3]],1,2).phi,1)
  assert.equal(correlation([[1],[2]],1,2).phi,-1)
})
test('rolling windows reproduce manual predictions',()=>{
  const rng=random(9), bins=Array(7).fill(0)
  for(let i=rows.length-100;i<rows.length;i++){
    const game=ticket(rng,weights(features(rows.slice(i-30,i)),[1,0]))
    bins[game.filter(n=>rows[i].includes(n)).length]++
  }
  assert.deepEqual(backtest(rows,{tests:100,window:30,seed:9},[1,0]).bins[0],bins)
})
test('genetic elitism and replay',()=>{
  const fit=evolve(rows.slice(0,-500),100,7,5)
  assert.deepEqual(fit,evolve(rows.slice(0,-500),100,7,5))
  assert.ok(fit.trace.every((x,i)=>i===0||x>=fit.trace[i-1]))
})
test('simulation converges to 0.6',()=>{
  const r=monteCarlo(weights(features(rows),[1,1]),42,50000)
  console.log(r.mean)
  for(const x of r.mean) assert.ok(Math.abs(x-.6)<.015)
})
test('sync fills gaps and rejects inconsistent or unavailable API',async t=>{
  const mock=t.mock.method(globalThis,'fetch',async url=>{
    const numero=url.endsWith('/2')?2:3
    return Response.json({numero,listaDezenas:rows[numero-1].map(String)})
  })
  assert.deepEqual(await sync(rows.slice(0,1)),rows.slice(0,3))
  mock.mock.mockImplementation(async()=>Response.json({numero:3,listaDezenas:rows[2]}))
  await assert.rejects(sync(rows.slice(0,1)),/Sequência/)
  mock.mock.mockImplementation(async()=>{throw Error('offline')})
  await assert.rejects(sync(rows),/offline/)
})
test('worker with fixed holdout',async()=>{
  globalThis.self={}
  let result
  globalThis.postMessage=r=>{result=r}
  await import('./worker.js')
  const run=rows=>self.onmessage({data:{rows,config:{window:100,tests:100,seed:7,generations:5,total:100}}})
  run(rows)
  const original=result.fit
  run([...rows.slice(0,-100),...rows.slice(-100).reverse()])
  assert.deepEqual(result.fit,original)
  validate([result.game])
})
import {hybrid,signals,nullRate} from './hybrid.js'
const config={window:100,tests:500,seed:42,generations:15,total:50000}
test('hybrid holdout, deterministic game and Monte Carlo',()=>{
  const a=hybrid(rows,config)
  console.log(a.fit.average,a.fit.active,a.history.mean,a.rate,a.candidateMean,a.game)
  const changed=rows.slice()
  changed[rows.length-1]=rows[1]
  const b=hybrid(changed,{...config,total:1000})
  assert.deepEqual(a.fit,b.fit)
  assert.ok(Math.abs(a.candidateMean-b.candidateMean)<=6/500+.00001)
  assert.ok(Math.abs(a.history.mean[0]-b.history.mean[0])<=6/500+.00001)
  assert.deepEqual(a.game,hybrid(rows,{...config,total:10}).game)
  validate([a.game])
  assert.equal(a.history.bins[0].reduce((a,b)=>a+b),500)
  assert.ok(Math.abs(a.simulation.mean[0]-.6)<.02)
})
test('constant columns and maximum window',()=>{
  assert.ok(signals(Array(30).fill(rows[0])).flat().every(Number.isFinite))
  const result=hybrid(rows,{...config,tests:1000,window:1000,total:100})
  validate([result.game])
})
test('null distribution matches exact overlap',()=>{
  assert.equal(nullRate(5,100,0,42),1)
  const none=[0,1,2,3,4,5].reduce((a,i)=>a*(54-i)/(60-i),1)
  assert.ok(Math.abs(nullRate(1,50000,1,42)-(1-none))<.01)
})
