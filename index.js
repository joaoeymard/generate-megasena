const range = n => Array.from({length:n}, (_,i)=>i)
export const numbers = range(60).map(i=>i+1)
export function random(seed) {
  let x = seed >>> 0
  return () => {
    x = (x + 0x6D2B79F5) >>> 0
    let t = Math.imul(x ^ x>>>15, x|1)
    t ^= t + Math.imul(t ^ t>>>7, t|61)
    return ((t ^ t>>>14) >>> 0) / 4294967296
  }
}
export function features(rows) {
  const count = Array(61).fill(0), gap = Array(61).fill(rows.length)
  rows.forEach((row,i)=>row.forEach(n=>{
    count[n]++
    gap[n]=rows.length-i-1
  }))
  return {count,gap,size:rows.length}
}
export function weights({count,gap,size},[frequency,delay]) {
  return numbers.map(n=>Math.exp(frequency*Math.log((count[n]+1)/(size/10+1))
    +delay*Math.log(Math.max(1,gap[n])/10)))
}
const uniform = numbers.map(()=>1)
export function ticket(rng,w=uniform,size=6) {
  const pool=w.slice(), out=[]
  if(!Number.isInteger(size)||size<6||size>20) throw RangeError('Dezenas inválidas')
  while(out.length<size) {
    let p=rng()*pool.reduce((a,b)=>a+b,0)
    let i=0
    while(i<59 && p>=pool[i]) p-=pool[i++]
    if(!pool[i]) i=pool.findLastIndex(v=>v>0)
    out.push(i+1)
    pool[i]=0
  }
  return out.sort((a,b)=>a-b)
}
export function correlation(rows,a,b) {
  let x=0,y=0,z=0
  for(const row of rows) {
    const u=row.includes(a),v=row.includes(b)
    x+=u; y+=v; z+=u*v
  }
  const n=rows.length
  return {both:z,phi:(n*z-x*y)/Math.sqrt(x*y*(n-x)*(n-y))}
}
const hits=(a,b)=>a.filter(n=>b.includes(n)).length
export function compare(total,trial) {
  const bins=[range(7).fill(0),range(7).fill(0)]
  let delta=0,squares=0
  for(let i=0;i<total;i++){
    const [a,b,target]=trial(i)
    const x=hits(a,target),y=hits(b,target)
    bins[0][x]++; bins[1][y]++
    delta+=x-y; squares+=(x-y)**2
  }
  return {bins,mean:bins.map(row=>row.reduce((s,c,i)=>s+c*i,0)/total),
    difference:delta/total,se:Math.sqrt(Math.max(0,squares-delta**2/total)/(total*(total-1)))}
}
export function backtest(rows,{window,tests,seed},genes) {
  const strategy=random(seed), control=random(seed^0x531adc)
  return compare(tests,i=>{
    const t=rows.length-tests+i
    const past=features(rows.slice(t-window,t))
    return [ticket(strategy,weights(past,genes)),ticket(control),rows[t]]
  })
}
export function monteCarlo(w,seed,total) {
  const draws=random(seed^0x36413), strategy=random(seed^0x8192), control=random(seed^0x1435)
  return compare(total,()=>[ticket(strategy,w),ticket(control),ticket(draws)])
}
// Optimize average log score of the six observed numbers on rolling training windows.
export function evolve(training,window,seed,generations,size=6) {
  const rng=random(seed^0x395a)
  const samples=range(100).map(i=>{
    const t=training.length-100+i
    return [features(training.slice(t-window,t)),training[t]]
  })
  function score(g) {
    let sum=0
    for(const [past,row] of samples){
      const w=weights(past,g), total=w.reduce((a,b)=>a+b)
      for(const n of row) sum+=Math.log(60*w[n-1]/total)
    }
    return sum/600
  }
  let pop=[[0,0],...range(19).map(()=>[rng()*4-2,rng()*4-2])]
  const trace=[]
  for(let i=0;i<generations;i++){
    const ranked=pop.map(g=>({g,score:score(g)})).sort((a,b)=>b.score-a.score)
    trace.push(ranked[0].score)
    const elite=ranked.slice(0,5).map(x=>x.g)
    const pick=()=>elite[Math.floor(rng()*5)]
    pop=[...elite,...range(15).map(()=>{
      const a=pick(),b=pick()
      return a.map((v,j)=>Math.min(2,Math.max(-2,(rng()<.5?v:b[j])+(rng()<.5?rng()-.5:0))))
    })]
  }
  if(size>6){
    const candidates=pop.slice(0,5).map(g=>{
      const draws=random(seed^0xb137)
      let hits=0
      for(const [past,row] of samples){
        const w=weights(past,g)
        for(let j=0;j<4;j++) hits+=ticket(draws,w,size).filter(n=>row.includes(n)).length
      }
      return {g,hits}
    })
    pop[0]=candidates.sort((a,b)=>b.hits-a.hits)[0].g
  }
  return {genes:pop[0],trace}
}
