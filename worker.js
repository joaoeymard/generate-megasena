import {train,signals,predict,nullRate} from './hybrid.js?v=6'
import {features,weights,ticket,random,evolve} from './index.js?v=6'
import {choose,simpleGames,portfolio,evaluate} from './budget.js?v=6'

self.onmessage=({data:{rows,config:c}})=>{
  const {tests,window,seed,generations,total,size=6}=c
  const start=rows.length-tests
  const prior=rows.slice(0,start)
  const fit=c.hybrid?train(prior,c):generations?evolve(prior,window,seed,generations,size):{genes:c.genes}
  const strategy=random(seed),control=random(seed^0x531adc)
  const games=simpleGames(choose(size,6),seed)
  const lookup=portfolio(games)
  function pick(i){
    const past=rows.slice(i-window,i)
    if(c.hybrid){
      const rng=random(seed^i^0x235a)
      return fit.active?predict(signals(past),fit.genes,rng,size):ticket(rng,undefined,size)
    }
    return ticket(i===rows.length?random(seed^0x3948):strategy,weights(features(past),fit.genes),size)
  }
  const game=pick(rows.length)
  let candidateHits=0
  const history=evaluate(tests,i=>{
    const t=start+i,chosen=pick(t)
    if(c.hybrid){
      const candidate=fit.active?chosen:predict(signals(rows.slice(t-window,t)),fit.genes,random(seed^t^0x235a),size)
      candidateHits+=rows[t].filter(x=>candidate.includes(x)).length
    }
    return [chosen,rows[t],ticket(control,undefined,size)]
  },size,lookup)
  const draws=random(seed^0x36413)
  const other=ticket(random(seed^0x1435),undefined,size)
  const simulation=evaluate(total,()=>[game,ticket(draws),other],size,lookup)
  const rate=c.hybrid?nullRate(tests,total,candidateHits,seed,size):null
  postMessage({game,fit,history,simulation,rate})
}
