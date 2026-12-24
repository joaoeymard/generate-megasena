import {features,correlation,numbers} from './index.js?v=3'
import {cached,parse,sync} from './loterias.js?v=3'
const $=id=>document.getElementById(id)
const val=id=>Number($(id).value)
const fmt=n=>n.toFixed(3).replace('.',',')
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
function report(id,title,description,r){
  const total=r.bins[0].reduce((a,b)=>a+b)
  $(id).innerHTML='<small>'+title+'</small><h2>'+fmt(r.mean[0])+' acertos por jogo</h2><p>'+description+'</p>'+
  '<table><tr><th>Acertos</th><th>Estratégia</th><th>Aleatório</th></tr>'+
  r.bins[0].map((n,i)=>'<tr><td>'+i+'</td><td style="--v:'+100*n/total+'%">'+n+'</td><td>'+r.bins[1][i]+'</td></tr>').join('')+
  '<tr><th>Média</th><th>'+fmt(r.mean[0])+'</th><th>'+fmt(r.mean[1])+'</th></tr></table>'+
  '<details><summary>Detalhes estatísticos</summary><p>Diferença média de '+fmt(r.difference)+' acertos. Erro padrão estimado de '+fmt(r.se)+'.</p></details>'
}
for(const id of ['first','second']){
  $(id).innerHTML=numbers.map(n=>'<option>'+pad(n)+'</option>').join('')
  $(id).onchange=pair
}
$('second').selectedIndex=1
function pair(){
  const a=val('first'),b=val('second')
  const {both,phi}=correlation(sample,a,b)
  $('pair').textContent=a===b?'Escolha duas dezenas diferentes.':both+' ocorrências juntas · φ '+(Number.isFinite(phi)?fmt(phi):'indefinido por falta de variação')
}
function run(){
  worker?.terminate()
  const mode=$('mode').selectedIndex, name=$('mode').value
  const c={window:val('windowSize'),tests:val('tests'),total:val('total'),seed:val('seed'),
    hybrid:mode===5,generations:[3,5].includes(mode)?val('generations'):0,genes:[[0,1],[1,0],[val('freq'),val('gap')],null,[0,0]][mode]}
  const preferences=$('freqText').textContent+' / '+$('gapText').textContent
  $('note').textContent='Simulando…'
  $('output').hidden=true
  worker=new Worker('./worker.js?v=3',{type:'module'})
  worker.onerror=()=>{$('note').textContent='Falha na simulação. Tente novamente.'}
  worker.onmessage=({data:r})=>{
    $('note').textContent=''
    $('output').hidden=false
    $('balls').innerHTML=r.game.map(n=>'<b>'+pad(n)+'</b>').join('')
    $('model').textContent=name+' · Código '+c.seed+' · Dados até o concurso '+rows.length
    $('details').textContent=mode===2 ? preferences : explanations[mode]
    const panel=$('evaluation')
    panel.hidden=!c.hybrid
    if(c.hybrid){
      const {active,average,genes,training}=r.fit
      $('details').textContent='Validação em 200 concursos: '+fmt(average)+' acertos por jogo. '+
        (active?'Modelo combinado em uso.':'Sem ganho sobre 0,600. Escolha ao acaso.')
      const rate=(100*r.rate).toLocaleString('pt-BR',{maximumFractionDigits:3})
      panel.innerHTML='<small>ESTRATÉGIA COMBINADA</small><h2>'+rate+
        '% das séries aleatórias igualaram ou superaram o modelo combinado</h2>'+
        '<p>O candidato obteve '+fmt(r.candidateMean)+' acertos por jogo no teste final. '+(active?'A tabela mostra o candidato.':'Como ele falhou na validação, a tabela compara dois métodos uniformes.')+'</p>'+
        '<p>Monte Carlo simulou '+c.total+' séries de '+c.tests+' concursos justos. Uma taxa baixa também pode surgir por acaso, especialmente após testar várias configurações.</p>'+
        '<details><summary>Como o sistema calculou</summary><p>Treino: '+training+' concursos · '+c.generations+' gerações. Validação encerrada no concurso '+(rows.length-c.tests)+'. O teste abaixo ficou fora de ambas as etapas.</p>'+
        '<p>Pesos do candidato '+(active?'selecionado':'descartado')+' (não são probabilidades): '+
        ['frequência na janela','frequência recente','atraso','correlação com o último sorteio'].map((label,i)=>label+' '+fmt(genes[i])).join(' · ')+'.</p></details>'
    }
    report('history','SORTEIOS REAIS','Concursos '+(rows.length-c.tests+1)+' a '+rows.length+'. Um jogo por método e concurso, usando apenas os '+c.window+' resultados anteriores.',r.history)
    report('simulation','SORTEIOS SIMULADOS',c.hybrid?c.total+' sorteios simulados com o jogo exibido fixo e um novo jogo ao acaso por rodada.':c.total+' sorteios simulados. A cada rodada, dois novos jogos enfrentam o mesmo sorteio. Média teórica de 0,600.',r.simulation)
    if(c.hybrid && !r.fit.active) $('history').querySelector('th:nth-child(2)').textContent='Uniforme'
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
