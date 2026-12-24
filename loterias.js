export function validate(rows){
  if(!Array.isArray(rows)||!rows.length||rows.some(row=>!Array.isArray(row)||row.length!==6||
    new Set(row).size!==6||row.some(n=>!Number.isInteger(n)||n<1||n>60))) throw Error('Histórico inválido')
  return rows
}
export function parse(text){
  return validate(text.trim().split(/\r?\n/).map(line=>/^\d{12}$/.test(line)?line.match(/../g).map(Number):[]))
}
const base='https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena'
async function get(url){
  const res=await fetch(url,{signal:AbortSignal.timeout(9000),cache:'no-store'})
  if(!res.ok) throw Error('API indisponível')
  return res.json()
}
const same=(a,b)=>a.every(n=>b.includes(n))
export async function sync(rows){
  const last=await get(base)
  const end=Number(last.numero)
  if(!Number.isInteger(end)||end<rows.length) throw Error('Concurso inconsistente')
  const read=(d,id)=>{
    if(Number(d.numero)!==id) throw Error('Sequência inválida')
    return validate([d.listaDezenas.map(Number)])[0]
  }
  const latest=read(last,end)
  if(end-rows.length>10){
    try{
      const bulk=await get('https://loteriascaixa-api.herokuapp.com/api/megasena')
      const sorted=bulk.sort((a,b)=>a.concurso-b.concurso)
      const all=validate(sorted.map((d,i)=>Number(d.concurso)===i+1?d.dezenas.map(Number):[]))
      if(all.length<=end && all.length>rows.length && rows.every((r,i)=>same(r,all[i]))) rows=all
    }catch{/* Continue from the last complete cache. */}
  }
  const result=rows.slice()
  for(let i=rows.length+1;i<=end;i++){
    result.push(i===end?latest:read(await get(base+'/'+i),i))
    if(i%10===0) save(result)
  }
  if(!same(latest,result.at(-1))) throw Error('Divergência no último concurso')
  save(result)
  return result
}
function save(rows){
  try{localStorage.setItem('mega-v2',JSON.stringify(rows))}catch{}
}
export function cached(fallback){
  try{
    const rows=validate(JSON.parse(localStorage.getItem('mega-v2')))
    if(rows.length>=fallback.length && fallback.every((r,i)=>same(r,rows[i]))) return rows
  }catch{}
  return fallback
}
