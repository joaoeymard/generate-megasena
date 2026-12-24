import {hybrid} from './hybrid.js'
import {features,weights,ticket,random,evolve,monteCarlo,backtest} from './index.js?v=3'
self.onmessage=({data:{rows,config:c}})=>{
  if(c.hybrid) return postMessage(hybrid(rows,c))
  const {tests,window,seed,generations,total}=c
  const fit=generations ? evolve(rows.slice(0,-tests),window,seed,generations) : {genes:c.genes}
  const w=weights(features(rows.slice(-window)),fit.genes)
  postMessage({fit,game:ticket(random(seed^0x3948),w),
    history:backtest(rows,c,fit.genes),simulation:monteCarlo(w,seed,total)})
}
