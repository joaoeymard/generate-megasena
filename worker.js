import {hybrid} from './hybrid.js'
import {compare,features,weights,ticket,random,evolve,monteCarlo,backtest} from './index.js?v=5'
self.onmessage=({data:{rows,config:c}})=>{
  if(c.hybrid) return postMessage(hybrid(rows,c))
  const {tests,window,seed,generations,total}=c
  const fit=generations ? evolve(rows.slice(0,-tests),window,seed,generations) : {genes:c.genes}
  const w=weights(features(rows.slice(-window)),fit.genes)
  const game=ticket(random(seed^0x3948),w)
  const draws=random(seed^0x36413), control=random(seed^0x1435)
  const fixed=compare(total,()=>[game,ticket(control),ticket(draws)])
  postMessage({fit,game,fixed,
    history:backtest(rows,c,fit.genes),simulation:monteCarlo(w,seed,total)})
}
