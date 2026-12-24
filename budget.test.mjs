import test from 'node:test'
import assert from 'node:assert/strict'
import {choose,price,split,portfolio,simpleGames,evaluate,money} from './budget.js?v=6'
import {ticket,random} from './index.js?v=6'
test('prices and simultaneous wins',()=>{
  assert.deepEqual([6,7,8,10,20].map(price),[6,42,168,1260,232560])
  assert.deepEqual(split(8,6).slice(4),[15,12,1])
  assert.deepEqual(split(20,6).slice(4),[1365,84,1])
  assert.deepEqual(split(8,5).slice(4),[15,3,0])
  assert.deepEqual(split(8,4).slice(4),[6,0,0])
})
test('all sizes: expansion and distinct simple games vs direct enumeration',()=>{
 const rng=random(3)
 for(let n=6;n<=20;n++){
  const game=ticket(rng,undefined,n)
  assert.equal(new Set(game).size,n)
  const games=simpleGames(choose(n,6),42)
  assert.equal(new Set(games.map(String)).size,choose(n,6))
  const lookup=portfolio(games)
  for(const draw of [games[0],games.at(-1).slice().reverse(),ticket(rng)]){
    const bins=Array(7).fill(0)
    for(const g of games) bins[g.filter(x=>draw.includes(x)).length]++
    assert.deepEqual(lookup(draw),bins)
  }
  const bins=Array(7).fill(0)
  function expand(i,left,hits){
    if(!left){bins[hits]++;return}
    for(let j=i;j<=n-left;j++)expand(j+1,left-1,hits+Number(j<6))
  }
  expand(0,6,0)
  assert.deepEqual(bins,split(n,6))
 }
})
test('one winning draw, many prizes, equal cost',()=>{
 const draw=[1,2,3,4,5,6],game=[...draw,7,8]
 const r=evaluate(2,()=>[game,draw,game],8,portfolio(simpleGames(28,3)))
 assert.equal(r.selected.wins,2)
 assert.equal(r.selected.multi,2)
 assert.equal(r.cost,336)
 for(const book of [r.simple,r.uniform,r.selected])assert.equal(book.bins.reduce((a,b)=>a+b),56)
 assert.deepEqual(money(r.selected,r.cost,[1,10,100]),{gross:470,net:134})
})
