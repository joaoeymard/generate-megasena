import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('local startup and first game with a hanging network',async t=>{
  const html=readFileSync('index.html','utf8')
  const elements=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(([,id])=>[id,{parentElement:{},selectedIndex:0,setAttribute(){}}]))
  const snapshot=html.split('id="snapshot" type="text/plain">')[1].split('</script>')[0]
  assert.equal(snapshot.trim(),readFileSync('historico.txt','utf8').trim())
  elements.snapshot.textContent=snapshot
  elements.run.disabled=true
  for(const [id,value] of Object.entries({windowSize:30,tests:100,total:10000,seed:42,first:1,second:2})) elements[id].value=value
  globalThis.document={getElementById:id=>elements[id]}
  t.mock.method(globalThis,'fetch',()=>new Promise(()=>{}))
  t.mock.timers.enable({apis:['setTimeout']})
  globalThis.self={}
  const src=html.match(/type="module" src="([^"]+)"/)[1]
  let done
  const result=new Promise(resolve=>{done=resolve})
  globalThis.Worker=class {
    constructor(url){this.url=url}
    terminate(){}
    async postMessage(data){
      assert.equal(data.rows.length,2797)
      globalThis.postMessage=data=>{this.onmessage({data});done()}
      await import(this.url)
      self.onmessage({data})
    }
  }
  await import(src)
  assert.equal(elements.run.disabled,false)
  await result
  assert.equal(elements.output.hidden,false)
  for(const mode of [0,1,2,3,4,5]){
    elements.mode.selectedIndex=mode
    elements.form.onchange()
    assert.ok(elements.explain.textContent)
    assert.equal(elements.freq.disabled,mode!==2)
    assert.equal(elements.gap.disabled,mode!==2)
    assert.equal(elements.generations.disabled,![3,5].includes(mode))
  }
  elements.freq.value=-2
  elements.gap.value=0
  elements.form.oninput()
  assert.match(elements.freqText.textContent,/menos vezes/)
  assert.equal(elements.gapText.textContent,'Sem preferência')
  assert.equal(elements.balls.innerHTML.match(/<b>/g).length,6)
  t.mock.timers.tick(12000)
  assert.match(elements.status.textContent,/2797/)
  assert.equal(elements.run.disabled,false)
})
