import {features,correlation,numbers} from './index.js?v=5'
import {cached,parse,sync} from './loterias.js?v=3'
const $=id=>document.getElementById(id)
const val=id=>Number($(id).value)
const pad=n=>String(n).padStart(2,'0')
let rows, sample, worker
const quantity=n=>n.toLocaleString('pt-BR')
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
modes()
$('defaults').onclick=()=>{
  $('form').reset()
  modes()
  if(rows) run()
}
$('form').onchange=$('form').oninput=()=>{
  modes()
  $('note').textContent='Toque em “Gerar jogo e comparar” para aplicar suas escolhas.'
}
function breakdown(r,label){
  const names=['Nenhum','1 número','2 números','3 números','4 · Quadra','5 · Quina','6 · Sena']
  return '<table><thead><tr><th>Acertos</th><th>'+label+'</th><th>Ao acaso</th></tr></thead><tbody>'+
    r.bins[0].map((n,i)=>'<tr><td>'+names[i]+'</td><td>'+quantity(n)+'</td><td>'+quantity(r.bins[1][i])+'</td></tr>').join('')+
    '</tbody></table><p>Cada linha mostra em quantos sorteios isso aconteceu.</p>'
}
function report(id,r,label,extra='',randomChoice=false){
  const fixed=id==='simulation'
  const total=r.bins[0].reduce((a,b)=>a+b)
  const hits=r.bins.map(row=>row.reduce((s,n,i)=>s+n*i,0))
  const prizes=r.bins.map(row=>row[4]+row[5]+row[6])
  const title=fixed?'Seu jogo em '+quantity(total)+' simulações':'O método em '+quantity(total)+' sorteios reais'
  const outcome=prizes[0]===0?'Nenhum sorteio com 4 ou mais acertos':
    '4 ou mais acertos em '+quantity(prizes[0])+(prizes[0]===1?' sorteio':' sorteios')
  const diff=prizes[0]-prizes[1]
  const comparison=diff===0?'Empate com o jogo ao acaso.':quantity(Math.abs(diff))+
    (Math.abs(diff)===1?' vez':' vezes')+(diff>0?' a mais':' a menos')+' que o jogo ao acaso.'
  const context=fixed?'Os mesmos seis números em cada sorteio.':randomChoice?
    'Dois jogos ao acaso por sorteio.':'Um novo jogo antes de cada sorteio passado.'
  $(id).innerHTML='<small>'+title+'</small><h2>'+outcome+'</h2>'+
    '<p>'+comparison+' '+context+'</p>'+
    '<table><thead><tr><th>Resultado</th><th>'+label+'</th><th>Ao acaso</th></tr></thead>'+
    '<tbody><tr><td>Acertos somados</td><td>'+quantity(hits[0])+'</td><td>'+quantity(hits[1])+'</td></tr>'+
    '<tr><td>Sorteios com 4 ou mais</td><td>'+quantity(prizes[0])+'</td><td>'+quantity(prizes[1])+'</td></tr></tbody></table>'+
    '<details><summary>Ver de 0 a 6 acertos</summary>'+breakdown(r,label)+extra+'</details>'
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
  const c={window:val('windowSize'),tests:val('tests'),total:val('total'),seed:val('seed'),
    hybrid:mode===5,generations:[3,5].includes(mode)?val('generations'):0,genes:[[0,1],[1,0],[val('freq'),val('gap')],null,[0,0]][mode]}
  const preferences=$('freqText').textContent+' / '+$('gapText').textContent
  $('note').textContent='Simulando…'
  $('output').hidden=true
  worker=new Worker('./worker.js?v=5',{type:'module'})
  worker.onerror=()=>{$('note').textContent='Falha na simulação. Tente novamente.'}
  worker.onmessage=({data:r})=>{
    $('note').textContent=''
    $('output').hidden=false
    $('balls').innerHTML=r.game.map(n=>'<b>'+pad(n)+'</b>').join('')
    const fallback=c.hybrid && !r.fit.active
    const randomChoice=fallback || mode===4
    $('model').textContent=fallback?'Jogo escolhido ao acaso':name
    $('details').textContent=fallback?'Na avaliação inicial, combinar os critérios não superou a média esperada ao acaso.':'A comparação vale só para este teste.'
    const panel=$('evaluation')
    panel.hidden=false
    panel.innerHTML='<p>Código '+c.seed+' · Concursos '+(rows.length-c.tests+1)+' a '+rows.length+
      ' · Chance de acertar os seis: 1 em 50.063.860.</p>'
    if(mode===2) panel.innerHTML+='<p>'+preferences+'</p>'
    if(c.hybrid){
      const rate=(100*r.rate).toLocaleString('pt-BR',{maximumFractionDigits:3})
      panel.innerHTML+='<p>Em '+rate+'% dos testes, o acaso igualou ou superou o método combinado'+(fallback?' descartado':'')+'.</p>'
    }
    const extra=r.fixed?'<details><summary>Se o jogo variasse a cada simulação</summary>'+breakdown(r.simulation,'Método')+'</details>':''
    report('simulation',r.fixed||r.simulation,'Seu jogo',extra)
    report('history',r.history,randomChoice?'Jogo A':'Método','',randomChoice)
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
