import {choose,price,money} from './budget.js?v=6'
import {features,correlation,numbers} from './index.js?v=6'
import {cached,parse,sync} from './loterias.js?v=3'
const $=id=>document.getElementById(id)
const val=id=>Number($(id).value)
const pad=n=>String(n).padStart(2,'0')
let rows, sample, worker
const quantity=n=>n.toLocaleString('pt-BR')
const cash=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0,minimumFractionDigits:0})
const simpleLabel=n=>n===6?'1 jogo simples':quantity(choose(n,6))+' jogos simples'
function help(id,title,text){
  $(id).onclick=()=>{
    $('topic').textContent=title
    $('answer').textContent=text
    $('guide').showModal()
  }
}
$('closeGuide').onclick=()=>$('guide').close()
help('budgetHelp','Mesmo valor, duas escolhas','Um jogo de 8 dezenas reúne 28 combinações de 6. Com o mesmo valor, o simulador também monta 28 jogos simples diferentes ao acaso. A chance de sena é igual. O que muda é como os prêmios menores se distribuem.')
help('cashHelp','Como calculamos o saldo','Cada combinação de 6 custa R$ 6. Somamos os prêmios e descontamos o custo de todos os sorteios. Os valores são exemplos editáveis, inclusive no histórico. Na prática, os prêmios variam e podem ser divididos.')
help('winsHelp','Como ler a comparação','Um sorteio pode render vários prêmios. Com 8 dezenas e 6 acertos, por exemplo, são 1 sena, 12 quinas e 15 quadras. Isso conta como um único sorteio premiado. As simulações repetem os jogos. No histórico, o método gera um jogo por concurso e os simples ficam fixos.')
const explanations=[
  'Dá preferência aos números que estão há mais sorteios sem aparecer.',
  'Dá preferência aos números que mais apareceram no período escolhido.',
  'Arraste para o lado que prefere. No centro, o critério não influencia a escolha.',
  'O sistema testa várias formas de combinar frequência e tempo sem sair usando sorteios passados.',
  'Todos os números têm a mesma chance de entrar no jogo. O histórico serve apenas para conferir resultados e mostrar o mapa.',
  'O sistema combina frequência, tempo sem sair e números que saem juntos. Se não superar a média esperada na primeira avaliação, escolhe ao acaso.'
]
function preference(id,low,high){
  const v=val(id)
  const level=Math.round(Math.abs(v)*10)
  const text=level ? (v<0?low:high)+' · intensidade '+level+' de 20' : 'Sem preferência'
  $(id+'Text').textContent=text
  $(id).setAttribute('aria-valuetext',text)
}
function modes(){
  const mode=$('mode').selectedIndex
  const n=val('size')
  $('price').textContent=cash(price(n))
  $('budget').textContent='Compare com '+simpleLabel(n)+' pelo mesmo valor.'
  $('explain').textContent=explanations[mode]
  preference('freq','Saíram menos vezes','Saíram mais vezes')
  preference('gap','Saíram recentemente','Há mais tempo sem sair')
  $('pastHint').textContent=mode===4?'Muda apenas o mapa de frequência e a comparação entre dois números.':
    'Para cada jogo, considera os '+quantity(val('windowSize'))+' sorteios imediatamente anteriores.'
  $('recap').textContent=quantity(val('tests'))+' sorteios reais e '+quantity(val('total'))+' simulados.'
  for(const id of ['freq','gap','generations']){
    const hide=id==='generations' ? ![3,5].includes(mode) : mode!==2
    $(id).parentElement.hidden=hide
    $(id).disabled=hide
  }
}
$('form').addEventListener('invalid',e=>{
  const group=e.target.closest('details')
  if(group) group.open=true
},true)
modes()
$('defaults').onclick=()=>{
  $('form').reset()
  modes()
  if(rows) run()
}
$('form').onchange=$('form').oninput=()=>{
  modes()
  $('output').hidden=true
  worker?.terminate()
  $('note').textContent='Toque em “Gerar jogo e comparar” para aplicar suas escolhas.'
}
function report(id,r,c,label){
  const fixed=id==='simulation'
  const a=r.selected,b=r.simple
  const payout=book=>money(book,r.cost,c.values)
  const diff=a.wins-b.wins
  const title=fixed?'Seu jogo em '+quantity(r.total)+' simulações':'O método em '+quantity(r.total)+' sorteios reais'
  const outcome=diff===0?'Empate em sorteios com prêmio':
    quantity(Math.abs(diff))+(Math.abs(diff)===1?' sorteio premiado':' sorteios premiados')+(diff>0?' a mais':' a menos')
  function table(first,second,other,items){
    return '<table><thead><tr><th>Resultado</th><th>'+label+'</th><th>'+other+'</th></tr></thead><tbody>'+
      items.map(([key,get])=>'<tr><td>'+key+'</td><td>'+get(first)+'</td><td>'+get(second)+'</td></tr>').join('')+'</tbody></table>'
  }
  const summary=[
    ['Sorteios com prêmio',x=>quantity(x.wins)],
    ['Saldo total',x=>cash(payout(x).net)]
  ]
  const prizes=[
    ['Quadras',x=>quantity(x.bins[4])],['Quinas',x=>quantity(x.bins[5])],['Senas',x=>quantity(x.bins[6])],
    ['Sorteios com vários prêmios',x=>quantity(x.multi)],
    ['Prêmios em R$',x=>cash(payout(x).gross)],['Custo total',()=>cash(r.cost)]
  ]
  const best=Array.from({length:7},(_,i)=>[i+' '+(i===1?'acerto':'acertos'),x=>quantity(x.best[i])])
  $(id).innerHTML='<small>'+title+'</small><h2>'+outcome+'</h2>'+
    '<p>'+(fixed?'Mesmos números em todas as rodadas.':'O método escolhe de novo a cada sorteio.')+'</p>'+
    table(a,b,'Simples',summary)+
    '<details><summary>Ver prêmios e gastos</summary>'+table(a,b,'Simples',prizes)+'</details>'+
    '<details><summary>Melhor resultado por sorteio</summary>'+table(a,b,'Simples',best)+'</details>'+
    (c.size>6?'<details><summary>Comparar com '+c.size+' dezenas ao acaso</summary>'+table(a,r.uniform,'Ao acaso',summary.concat(prizes))+'</details>':'')
}
for(const id of ['first','second']){
  $(id).innerHTML=numbers.map(n=>'<option>'+pad(n)+'</option>').join('')
  $(id).onchange=pair
}
$('second').selectedIndex=1
function pair(){
  const a=val('first'),b=val('second')
  const {both}=correlation(sample,a,b)
  $('pair').textContent=a===b?'Escolha duas dezenas diferentes.':quantity(both)+(both===1?' vez':' vezes')+' em '+quantity(sample.length)+' sorteios.'
}
function run(){
  worker?.terminate()
  const mode=$('mode').selectedIndex, name=$('mode').value
  const c={size:val('size'),values:['four','five','six'].map(val),window:val('windowSize'),tests:val('tests'),total:val('total'),seed:val('seed'),
    hybrid:mode===5,generations:[3,5].includes(mode)?val('generations'):0,genes:[[0,1],[1,0],[val('freq'),val('gap')],null,[0,0]][mode]}
  const preferences=$('freqText').textContent+' / '+$('gapText').textContent
  $('note').textContent='Simulando…'
  $('output').hidden=true
  worker=new Worker('./worker.js?v=6',{type:'module'})
  worker.onerror=()=>{$('note').textContent='Falha na simulação. Tente novamente.'}
  worker.onmessage=({data:r})=>{
    $('note').textContent=''
    $('output').hidden=false
    $('compareTitle').textContent='1 jogo de '+c.size+' dezenas × '+simpleLabel(c.size)
    $('odds').textContent='Mesma chance de sena nos dois lados: '+quantity(choose(c.size,6))+' em 50.063.860.'
    $('balls').innerHTML=r.game.map(n=>'<b>'+pad(n)+'</b>').join('')
    const fallback=c.hybrid && !r.fit.active
    $('model').textContent=fallback?'Jogo escolhido ao acaso':name
    $('details').textContent=fallback?'Na avaliação inicial, combinar os critérios não superou a média esperada ao acaso.':'A comparação vale só para este teste.'
    const panel=$('evaluation')
    panel.hidden=false
    panel.innerHTML='<p>Código '+c.seed+' · Concursos '+(rows.length-c.tests+1)+' a '+rows.length+
      ' · '+c.size+' dezenas por jogo.</p>'
    if(mode===2) panel.innerHTML+='<p>'+preferences+'</p>'
    if(c.hybrid){
      const rate=(100*r.rate).toLocaleString('pt-BR',{maximumFractionDigits:3})
      panel.innerHTML+='<p>Em '+rate+'% dos testes, o acaso igualou ou superou o método combinado'+(fallback?' descartado':'')+'.</p>'
    }
    report('simulation',r.simulation,c,'Seu jogo')
    report('history',r.history,c,'Método')
    sample=rows.slice(-c.window)
    $('period').textContent='ÚLTIMOS '+c.window+' CONCURSOS DA BASE'
    const {count}=features(sample), max=Math.max(...count)
    $('map').innerHTML=numbers.map(n=>{
      const v=count[n]/max
      return '<div style="background:hsl(160 55% '+(97-76*v)+'%);color:'+(v>.65?'white':'#092e25')+'"><b>'+pad(n)+'</b>'+count[n]+'×</div>'
    }).join('')
    pair()
    worker.terminate()
  }
  worker.postMessage({rows,config:c})
}
$('form').onsubmit=e=>{e.preventDefault();run()}
$('next').onclick=()=>{$('seed').value=(val('seed')+1)>>>0;$('form').requestSubmit()}
async function refresh(){
  const base='Base local até o concurso '+rows.length
  $('status').textContent=base+' · Atualizando em segundo plano…'
  const timer=setTimeout(()=>{$('status').textContent=base+' · Atualização ainda não confirmada.'},12000)
  try{
    const updated=await sync(rows)
    if(updated.length>rows.length){
      rows=updated
      if($('form').checkValidity()) run()
    }
    $('status').textContent='Resultado conferido para o concurso '+rows.length+' · CAIXA'
  }catch{
    $('status').textContent=base+' · Atualização não confirmada.'
  }finally{
    clearTimeout(timer)
  }
}
try{
  rows=cached(parse($('snapshot').textContent))
  $('run').disabled=false
  $('retry').hidden=true
  run()
  refresh()
}catch(error){
  console.error(error)
  $('status').textContent='Falha ao iniciar o laboratório.'
  $('retry').hidden=false
}
