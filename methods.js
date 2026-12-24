import {random,ticket,features,weights,evolve} from './index.js?v=6'
import {predict,signals,train} from './hybrid.js?v=6'
import {split,price} from './budget.js?v=6'

export const labels=['Há mais tempo sem sair','Saem mais vezes','Suas preferências','Ajuste automático','Ao acaso','Combinado']
export const rounds=10000

// Exact upper tails of total hits for predictions made before each fair draw.
export function tails(n,size){
  const mass=splitDraw(size)
  const dp=new Float64Array(6*n+1)
  dp[0]=1
  for(let t=1;t<=n;t++){
    for(let i=t*6;i>=0;i--){
      let p=0
      for(let k=0;k<=6&&k<=i;k++) p+=mass[k]*dp[i-k]
      dp[i]=p
    }
  }
  for(let i=dp.length-2;i>=0;i--) dp[i]=Math.min(1,dp[i]+dp[i+1])
  return dp
}
function splitDraw(size){
  const p=[1]
  for(let k=0;k<6;k++)p.push(p[k]*(size-k)*(6-k)/((k+1)*(55-size+k)))
  const sum=p.reduce((a,b)=>a+b)
  return p.map(x=>x/sum)
}

function books(){
  return labels.map(()=>({hits:0,wins:0,blocks:[0,0,0,0,0],prizes:[0,0,0],distinct:new Set()}))
}
function record(records,games,draw,block,awards){
  games.forEach((game,i)=>{
    const b=records[i]
    const h=draw.reduce((s,x)=>s+Number(game.includes(x)),0)
    b.distinct.add(game.join(','))
    b.blocks[block]+=h
    b.hits+=h
    if(h>=4){
      b.wins++
      for(let k=0;k<3;k++)b.prizes[k]+=awards[h][k+4]
    }
  })
}
function finish(records,n,c,tail){
  return records.map((b,i)=>{
    const gross=b.prizes.reduce((s,v,j)=>s+v*c.values[j],0)
    return {...b,distinct:b.distinct.size,avg:b.hits/n,net:gross-n*price(c.size),
      above:b.blocks.filter(h=>h>n/5*c.size/10).length,
      adjusted:tail&&i!==4?Math.min(1,5*tail[b.hits]):null}
  })
}
export function evaluateMethods(rows,c,count=rounds){
  const {window,tests,seed,size,custom,steps}=c
  const start=rows.length-tests
  if(start<window+600||tests%5||count%5) throw Error('Amostra insuficiente')
  const past=rows.slice(0,start)
  const automatic=evolve(past,window,seed,steps,size)
  const fit=train(past,{window,seed,generations:steps,size})
  const genes=[[0,1],[1,0],custom,automatic.genes,[0,0]]
  const awards=Array.from({length:7},(_,i)=>split(size,i))
  function generator(key){
    // Common uniforms reduce noise between methods and give identical games for identical settings.
    const streams=genes.map(()=>random(key))
    return (prior,t)=>{
      const f=features(prior)
      const games=genes.map((g,i)=>ticket(streams[i],weights(f,g),size))
      const rng=random(key^t^0x235a)
      games.push(predict(signals(prior),fit.genes,rng,size))
      return games
    }
  }
  const real=books(),sim=books(),pick=generator(seed)
  for(let t=start;t<rows.length;t++){
    const games=pick(rows.slice(t-window,t),t)
    record(real,games,rows[t],Math.floor((t-start)*5/tests),awards)
  }
  for(let block=0;block<5;block++){
    const key=(seed+Math.imul(block+1,0x9e3779b9))>>>0
    const next=generator(key),draw=random(key^0x8c12ad)
    const sequence=rows.slice(-window)
    for(let t=0;t<count/5;t++){
      const games=next(sequence.slice(t),t)
      const target=ticket(draw)
      record(sim,games,target,block,awards)
      sequence.push(target)
    }
  }
  return {real:finish(real,tests,c,tails(tests,size)),sim:finish(sim,count,c),
    fallback:!fit.active,fit:fit.genes,automatic:automatic.genes}
}
