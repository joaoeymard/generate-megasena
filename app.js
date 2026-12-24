import {labels,rounds} from './methods.js?v=7'
import {choose,price,money} from './budget.js?v=6'
import {features,correlation,numbers} from './index.js?v=6'
import {cached,parse,sync} from './loterias.js?v=3'
const $=id=>document.getElementById(id)
const val=id=>Number($(id).value)
function pageCode(){
  let code=crypto.getRandomValues(new Uint32Array(1))[0]
  try{
    if(sessionStorage.getItem('mega-last-code')===String(code)) code=(code+1)>>>0
    sessionStorage.setItem('mega-last-code',String(code))
  }catch{ /* Storage may be disabled. */ }
  return String(code)
}
$('seed').defaultValue=$('seed').value=pageCode()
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
  resetLab()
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
    table(a,b,quantity(choose(c.size,6))+(c.size===6?' jogo de 6':' jogos de 6'),summary)+
    '<details><summary>Ver prêmios e gastos</summary>'+table(a,b,quantity(choose(c.size,6))+(c.size===6?' jogo de 6':' jogos de 6'),prizes)+'</details>'+
    '<details><summary>Melhor resultado por sorteio</summary>'+table(a,b,quantity(choose(c.size,6))+(c.size===6?' jogo de 6':' jogos de 6'),best)+'</details>'+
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
let lab
help('methodHelp','Como ler a comparação','Média é quantos números o jogo acertou por sorteio. A última coluna conta em quantos dos cinco períodos a média superou o esperado ao acaso. Uma boa posição não prevê o próximo resultado.')
help('chanceHelp','Pode ser sorte?','Testamos se a média histórica supera o esperado por acaso. Só destacamos uma diferença quando o valor p ajustado é menor que 5%. Ele considera os cinco métodos comparados, mas não novas tentativas com outros ajustes.')
function resetLab(){
  lab?.terminate()
  $('rank').innerHTML=''
  $('checkMethods').disabled=false
  $('checkMethods').textContent='Comparar os 6 métodos'
}
function prepareLab(c){
  $('checkMethods').onclick=()=>{
    const button=$('checkMethods')
    button.disabled=true
    button.textContent='Comparando…'
    const fail=()=>{
      button.textContent='Falha ao comparar · tentar de novo'
      button.disabled=false
      lab?.terminate()
    }
    try{
      lab=new Worker('./methods-worker.js?v=7',{type:'module'})
      lab.onerror=fail
      lab.onmessage=({data})=>{
        $('rank').innerHTML=ranking(data,c)
        button.textContent='Comparação concluída'
        lab.terminate()
      }
      lab.postMessage({rows,config:c})
    }catch{fail()}
  }
}
const decimal=x=>x.toLocaleString('pt-BR',{minimumFractionDigits:3,maximumFractionDigits:3})
function ranking(data,c){
  const order=labels.map((_,i)=>i).sort((a,b)=>data.real[b].hits-data.real[a].hits)
  const evidence=order.filter(i=>i!==4&&data.real[i].adjusted<.05)
  const headline=evidence.length?'Acima do esperado neste teste: '+evidence.map(i=>labels[i]).join(', '):'Nenhum método mostrou vantagem clara'
  function table(items,group,indices=order){
    return '<table><thead><tr><th>Método</th>'+items.map(([title])=>'<th>'+title+'</th>').join('')+'</tr></thead><tbody>'+
      indices.map(i=>'<tr><th scope="row">'+labels[i]+'</th>'+items.map(([,fn])=>'<td>'+fn(group[i])+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
  }
  const stats=[['Média',x=>decimal(x.avg)],['Acima do acaso',x=>x.above+' de 5']]
  const prizeTable=group=>table([['Com prêmio',x=>quantity(x.wins)],['Saldo fictício',x=>cash(x.net)]],group)
  const score=x=>x.adjusted===null?'Referência':x.adjusted<.001?'&lt; 0,1%':(100*x.adjusted).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%'
  return '<h2>'+headline+'</h2><p>'+quantity(c.tests)+' sorteios reais · '+c.size+' dezenas · esperado ao acaso: '+decimal(c.size/10)+' acertos por jogo.</p>'+
    table(stats,data.real)+
    (data.fallback?'<p>Combinado avaliado para comparação. Na geração do jogo, ele não passou na validação.</p>':'')+
    '<details><summary>Ver os cinco períodos</summary><p>'+c.tests/5+' sorteios por período, do mais antigo ao mais recente.</p>'+
    order.map(i=>'<p><b>'+labels[i]+'</b><br>'+data.real[i].blocks.map(h=>decimal(h*5/c.tests)).join(' · ')+'</p>').join('')+'</details>'+
    '<details><summary>Prêmios no histórico</summary>'+prizeTable(data.real)+'</details>'+
    '<details><summary>Ver '+quantity(rounds)+' simulações por método</summary><p>Novos jogos a cada rodada. A mesma combinação pode se repetir.</p>'+
    table([['Média',x=>decimal(x.avg)],['Jogos distintos',x=>quantity(x.distinct)]],data.sim)+prizeTable(data.sim)+'</details>'+
    '<details><summary>Teste contra o acaso</summary><p>O valor p mede quão incomum seria essa média ou uma maior em sorteios justos.</p>'+
    table([['Valor p ajustado',score]],data.real)+'</details>'
}

function run(){
  resetLab()
  worker?.terminate()
  const mode=$('mode').selectedIndex, name=$('mode').value
  const c={steps:val('generations'),custom:[val('freq'),val('gap')],size:val('size'),values:['four','five','six'].map(val),window:val('windowSize'),tests:val('tests'),total:val('total'),seed:val('seed'),
    hybrid:mode===5,generations:[3,5].includes(mode)?val('generations'):0,genes:[[0,1],[1,0],[val('freq'),val('gap')],null,[0,0]][mode]}
  const preferences=$('freqText').textContent+' / '+$('gapText').textContent
  $('note').textContent='Simulando…'
  $('output').hidden=true
  worker=new Worker('./worker.js?v=6',{type:'module'})
  worker.onerror=()=>{$('note').textContent='Falha na simulação. Tente novamente.'}
  worker.onmessage=({data:r})=>{
    $('note').textContent=''
    prepareLab(c)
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
