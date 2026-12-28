export function compactRecords(rows,limit=2800){
 const out=[]
 for(const row of rows){
  if(out.length===16||new TextEncoder().encode(JSON.stringify([...out,row])).length>limit)break
  out.push(row)
 }
 return out
}
export function topicRows(question,rows){
 const ignored=new Set('what about your know which where when does have tell that this from with show tasks task reminders reminder tomorrow today please more'.split(' '))
 const words=[...new Set(question.toLowerCase().match(/[a-z0-9]{3,}/g)||[])].filter(w=>!ignored.has(w))
 return rows.map(row=>{
  const title=row.title.toLowerCase().match(/[a-z0-9]+/g)||[]
  const score=words.reduce((n,w)=>n+(title.includes(w)?3:row.module.replace(/s$/,'')===w.replace(/s$/,'')?1:0),0)
  return {row,score}
 }).filter(x=>x.score).sort((a,b)=>b.score-a.score).slice(0,6).map(x=>x.row)
}
export function contextSlice(question,rows,usual,today,tomorrow){
 const date=/\btomorrow\b/i.test(question)?tomorrow:/\btoday\b/i.test(question)?today:null
 const scope=date?rows.filter(r=>r.date===date||r.module==='routines'):rows
 const matches=topicRows(question,scope)
 const agenda=/\b(priorities|overview|briefing|agenda|plans?|upcoming|day|schedule|deadlines?|summary|summarize)\b/i.test(question)
 const tasks=/\b(tasks?|reminders?)\b/i.test(question)
 const extra=date?scope:agenda?usual:tasks?usual.filter(r=>r.module==='tasks'):[]
 return compactRecords([...new Set([...matches,...extra])])
}
