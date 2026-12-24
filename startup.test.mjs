import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('local startup and first game with a hanging network',async t=>{
  const html=readFileSync('index.html','utf8')
  const elements=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(([,id])=>[id,{parentElement:{},selectedIndex:0,setAttribute(){},addEventListener(){}}]))
  const snapshot=html.split('id="snapshot" type="text/plain">')[1].split('</script>')[0]
  assert.equal(snapshot.trim(),readFileSync('historico.txt','utf8').trim())
  elements.snapshot.textContent=snapshot
  elements.run.disabled=true
  for(const [id,value] of Object.entries({size:6,four:1000,five:50000,six:10000000,windowSize:30,tests:100,total:10000,seed:42,first:1,second:2})) elements[id].value=value
  globalThis.document={getElementById:id=>elements[id]}
  t.mock.method(globalThis,'fetch',()=>new Promise(()=>{}))
  t.mock.timers.enable({apis:['setTimeout']})
  globalThis.self={}
  const src=html.match(/type="module" src="([^"]+)"/)[1]
  let done, reply
  const result=new Promise(resolve=>{done=resolve})
  globalThis.Worker=class {
    constructor(url){this.url=url}
    terminate(){}
    async postMessage(data){
      assert.equal(data.rows.length,2797)
      globalThis.postMessage=data=>{reply=data;this.onmessage({data});done()}
      await import(this.url)
      self.onmessage({data})
    }
  }
  t.mock.method(crypto,'getRandomValues',array=>{array[0]=123456;return array})
  await import(src)
  assert.equal(elements.seed.value,'123456')
  assert.equal(elements.seed.defaultValue,'123456')
  elements.seed.value='42'
  assert.equal(elements.run.disabled,false)
  await result
  assert.equal(elements.output.hidden,false)
  for(const mode of [0,1,2,3,4,5]){
    elements.mode.selectedIndex=mode
    elements.size.value=[6,7,8,10,15,20][mode]
    elements.form.onchange()
    elements.generations.value=5
    elements.freq.value=1
    elements.gap.value=.5
    const rendered=new Promise(resolve=>{done=resolve})
    elements.form.onsubmit({preventDefault(){}})
    await rendered
    assert.equal(elements.seed.value,'42')
    assert.equal(reply.game.length,elements.size.value)
    assert.equal(new Set(reply.game).size,elements.size.value)
    assert.match(elements.simulation.innerHTML,/Seu jogo em 10.000 simulações/)
    assert.ok(elements.simulation.innerHTML.includes('Sorteios com prêmio</td><td>'+reply.simulation.selected.wins.toLocaleString('pt-BR')+'</td>'))
    assert.match(elements.history.innerHTML,/O método em 100 sorteios reais/)
    assert.match(elements.simulation.innerHTML,/Senas/)
    assert.match(elements.simulation.innerHTML,/Saldo total/)
    assert.doesNotMatch(elements.simulation.innerHTML,/NaN|undefined/)
    assert.ok(elements.explain.textContent)
    assert.equal(elements.freq.disabled,mode!==2)
    assert.equal(elements.gap.disabled,mode!==2)
    assert.equal(elements.generations.disabled,![3,5].includes(mode))
  }
  const compared=new Promise(resolve=>{done=resolve})
  elements.checkMethods.onclick()
  await compared
  assert.match(elements.rank.innerHTML,/10.000 simulações por método/)
  assert.match(elements.rank.innerHTML,/Valor p ajustado/)
  assert.match(elements.rank.innerHTML,/Combinado/)
  assert.doesNotMatch(elements.rank.innerHTML,/NaN|undefined/)
  elements.freq.value=-2
  elements.gap.value=0
  elements.form.oninput()
  assert.match(elements.freqText.textContent,/menos vezes/)
  assert.equal(elements.gapText.textContent,'Sem preferência')
  assert.equal(elements.balls.innerHTML.match(/<b>/g).length,20)
  t.mock.timers.tick(12000)
  assert.match(elements.status.textContent,/2797/)
  assert.equal(elements.run.disabled,false)
})
