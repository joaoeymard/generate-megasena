import {random,ticket} from './index.js?v=6'
export function choose(n,k){
  if(k<0||k>n)return 0
  let v=1
  for(let i=1;i<=k;i++) v=v*(n-i+1)/i
  return v
}
export const price=n=>6*choose(n,6)
const array=()=>Array(7).fill(0)
const C=Array.from({length:61},(_,n)=>array().map((_,k)=>choose(n,k)))
export function split(n,h){
  return array().map((_,k)=>C[h][k]*C[n-h][6-k])
}
export function simpleGames(count,seed){
  const rng=random(seed^0x75bf1),seen=new Set(),games=[]
  while(games.length<count){
    const game=ticket(rng),key=game.join('-')
    if(!seen.has(key)){
      seen.add(key)
      games.push(game)
    }
  }
  return games
}
// Combinatorial number system: each sorted subset of size k has a unique rank.
// Count overlap moments by subset lookup, then invert to exact hit counts.
export function portfolio(games){
  const small=[null,...[1,2,3,4].map(k=>new Uint16Array(C[60][k]))]
  const five=new Map(), six=new Set()
  const masks=[]
  for(let mask=1;mask<64;mask++){
    const indices=[]
    for(let i=0;i<6;i++) if(mask&(1<<i)) indices.push(i)
    masks.push(indices)
  }
  function scan(row,build){
    const bins=array()
    bins[0]=games.length
    for(const indices of masks){
      const k=indices.length
      let rank=0
      for(let j=0;j<k;j++) rank+=C[row[indices[j]]-1][j+1]
      if(build){
        if(k<=4) small[k][rank]++
        else if(k===5) five.set(rank,(five.get(rank)||0)+1)
        else six.add(rank)
      }else bins[k]+=k<=4?small[k][rank]:k===5?(five.get(rank)||0):Number(six.has(rank))
    }
    return bins
  }
  for(const game of games) scan(game,true)
  return draw=>{
    const b=scan(draw.slice().sort((a,b)=>a-b),false)
    for(let k=6;k>0;k--)for(let j=0;j<k;j++) b[j]-=b[k]*C[k][j]
    return b
  }
}
export function evaluate(total,trial,n,lookup){
  const ledger=()=>({wins:0,bins:array(),best:array(),multi:0})
  const selected=ledger(),simple=ledger(),uniform=ledger()
  const outcomes=array().map((_,h)=>split(n,h))
  function add(book,bins){
    let best=0
    for(let i=0;i<=6;i++){
      book.bins[i]+=bins[i]
      if(bins[i]) best=i
    }
    book.best[best]++
    if(best>=4) book.wins++
    if(bins[4]+bins[5]+bins[6]>1) book.multi++
  }
  for(let i=0;i<total;i++){
    const [game,draw,other]=trial(i)
    const count=row=>draw.reduce((s,x)=>s+Number(row.includes(x)),0)
    add(selected,outcomes[count(game)])
    add(uniform,outcomes[count(other)])
    add(simple,lookup(draw))
  }
  return {selected,simple,uniform,total,cost:price(n)*total}
}
export function money(book,cost,values){
  const gross=values.reduce((s,v,i)=>s+v*book.bins[i+4],0)
  return {gross,net:gross-cost}
}
