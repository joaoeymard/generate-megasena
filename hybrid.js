import {numbers,features,random,ticket,compare} from './index.js?v=6'

// Correlations exclude the latest draw, used only to select the six anchors.
export function signals(past){
  const size=past.length, short=Math.floor(size/3)
  const {count,gap}=features(past)
  const recent=features(past.slice(-short)).count
  const anchors=past.at(-1), n=size-1
  const freq=Array(61).fill(0)
  const pairs=anchors.map(()=>Array(61).fill(0))
  for(const row of past.slice(0,-1)){
    for(const x of row) freq[x]++
    anchors.forEach((a,i)=>{
      if(row.includes(a)) for(const x of row) pairs[i][x]++
    })
  }
  return numbers.map(x=>{
    let phi=0, valid=0
    anchors.forEach((a,i)=>{
      const u=freq[x],v=freq[a],den=Math.sqrt(u*v*(n-u)*(n-v))
      if(x!==a && den){
        phi+=(n*pairs[i][x]-u*v)/den+1/59
        valid++
      }
    })
    return [(count[x]-size/10)/Math.sqrt(.09*size),
      (recent[x]-short/10)/Math.sqrt(.09*short),
      Math.log((gap[x]+1)/10),phi*Math.sqrt(n/(valid||1))]
  })
}

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]
export function predict(matrix,g,rng,size=6){
  if(g.every(x=>x===0)) return ticket(rng,undefined,size)
  const ranked=matrix.map((row,i)=>({n:i+1,value:dot(row,g),tie:rng()}))
  ranked.sort((a,b)=>b.value-a.value||b.tie-a.tie)
  return ranked.slice(0,size).map(x=>x.n).sort((a,b)=>a-b)
}

// Ranking objective: mean signal of drawn numbers relative to all 60,
// divided by the cross-sectional standard deviation of the score.
function objective(samples){
  const gain=[0,0,0,0], cov=gain.map(()=>gain.slice())
  for(const {matrix,target} of samples){
    const mean=gain.map((_,i)=>matrix.reduce((s,r)=>s+r[i],0)/60)
    for(const x of target) mean.forEach((m,i)=>gain[i]+=(matrix[x-1][i]-m)/6)
    for(const row of matrix) for(let i=0;i<4;i++) for(let j=0;j<4;j++)
      cov[i][j]+=(row[i]-mean[i])*(row[j]-mean[j])/60
  }
  return g=>dot(g,gain)/Math.sqrt(samples.length*(dot(g,cov.map(r=>dot(r,g)))+1e-10))
}
export function train(rows,{window,seed,generations,size=6}){
  const rng=random(seed^0x29ad)
  const data=[]
  for(let i=Math.max(window,rows.length-600);i<rows.length;i++)
    data.push({matrix:signals(rows.slice(i-window,i)),target:rows[i]})
  const score=objective(data.slice(0,-200))
  const validation=data.slice(-200)
  const gene=()=>rng()*2-1
  let pool=Array.from({length:24},()=>[gene(),gene(),gene(),gene()])
  const trace=[]
  for(let k=0;k<generations;k++){
    pool.sort((a,b)=>score(b)-score(a))
    trace.push(score(pool[0]))
    const elite=pool.slice(0,6)
    const parent=()=>elite[Math.floor(rng()*6)]
    pool=elite.concat(Array.from({length:18},()=>{
      const a=parent(),b=parent()
      return a.map((v,i)=>Math.max(-1,Math.min(1,(rng()<.5?v:b[i])+(rng()<.4?gene()*.25:0))))
    }))
  }
  // For expanded entries, select among the finalists on the training set only.
  if(size>6){
    const finalists=pool.slice(0,6).map(g=>{
      const ties=random(seed^0xc134)
      const hits=data.slice(0,-200).reduce((s,{matrix,target})=>
        s+predict(matrix,g,ties,size).filter(x=>target.includes(x)).length,0)
      return {g,hits}
    })
    pool[0]=finalists.sort((a,b)=>b.hits-a.hits)[0].g
  }
  const genes=pool[0]
  const tie=random(seed^0x257)
  const average=validation.reduce((s,{matrix,target})=>
    s+predict(matrix,genes,tie,size).filter(x=>target.includes(x)).length,0)/validation.length
  return {genes,trace,average,active:average>size/10,training:data.length-200}
}

// Under the uniform null the overlap has a hypergeometric distribution.
// Simulate batches of the same size as the historical test.
export function nullRate(tests,total,observed,seed,size=6){
  const rng=random(seed^0x3526)
  const cdf=[1]
  for(let k=0;k<6;k++) cdf.push(cdf[k]*(6-k)*(size-k)/((k+1)*(55-size+k)))
  const sum=cdf.reduce((a,b)=>a+b)
  let cumulative=0
  for(let i=0;i<7;i++) cdf[i]=cumulative+=cdf[i]/sum
  let matches=0
  for(let i=0;i<total;i++){
    let hits=0
    for(let j=0;j<tests;j++){
      const u=rng()
      let k=0
      while(k<6 && u>=cdf[k]) k++
      hits+=k
    }
    if(hits>=observed) matches++
  }
  return (matches+1)/(total+1)
}
export function hybrid(rows,c){
  const {window,seed,tests,total}=c
  const start=rows.length-tests
  const fit=train(rows.slice(0,start),c)
  const g=fit.active?fit.genes:[0,0,0,0]
  const pick=(i,genes=g)=>predict(signals(rows.slice(i-window,i)),genes,random(seed^i^0x235a))
  const control=random(seed^0x531adc)
  const history=compare(tests,i=>[pick(start+i),ticket(control),rows[start+i]])
  // Always audit the trained candidate, even when validation selected uniform.
  let candidateHits=Math.round(history.mean[0]*tests)
  if(!fit.active){
    candidateHits=0
    for(let i=start;i<rows.length;i++)
      candidateHits+=pick(i,fit.genes).filter(x=>rows[i].includes(x)).length
  }
  const rate=nullRate(tests,total,candidateHits,seed)
  const candidateMean=candidateHits/tests
  const game=pick(rows.length)
  const draws=random(seed^0x36413),baseline=random(seed^0x1435)
  const simulation=compare(total,()=>[game,ticket(baseline),ticket(draws)])
  return {fit,history,simulation,game,rate,candidateMean}
}
