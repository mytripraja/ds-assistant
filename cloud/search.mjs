const clean=s=>String(s||'').replace(/<[^>]*>/g,'').replace(/&(amp|quot|apos|lt|gt|#39);/g,(_,k)=>({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>','#39':"'"}[k])).trim().slice(0,240)
async function lookup(url){
 const res=await fetch(url,{headers:{'User-Agent':'DSAssistant/1.0 (https://assistant.deepusiva.com)'},redirect:'error',signal:AbortSignal.timeout(6500)})
 if(!res.ok)throw Error()
 return res
}
async function news(q){
 const xml=await (await lookup('https://news.google.com/rss/search?q='+q+'&hl=en-IN&gl=IN&ceid=IN:en')).text()
 if(!xml.includes('<channel>'))throw Error()
 return xml.split('<item>').slice(1,7).flatMap(item=>{
  const url=item.match(/<link>([^<]+)/)?.[1]?.replaceAll('&amp;','&')
  const title=clean(item.match(/<title>(.*?)<\/title>/)?.[1])
  const date=Date.parse(item.match(/<pubDate>(.*?)<\/pubDate>/)?.[1])
  return title&&url?.startsWith('https://news.google.com/rss/articles/')?[{title,url,info:Number.isFinite(date)?new Date(date).toISOString().slice(0,10):'Google News'}]:[]
 })
}
async function wiki(q){
 const data=await (await lookup('https://en.wikipedia.org/w/rest.php/v1/search/page?limit=3&q='+q)).json()
 return data.pages.map(p=>({title:clean(p.title),info:clean(p.excerpt),url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(p.key)}))
}
export async function search(request){
 const query=(await request.json().catch(()=>null))?.query
 const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
 if(typeof query!=='string'||!query.trim()||query.length>140)return reply({error:'Enter up to 140 characters.'},400)
 const q=encodeURIComponent(query.trim().toWellFormed())
 const [a,b]=await Promise.allSettled([news(q),wiki(q)])
 return reply({news:a.value??null,wiki:b.value??null})
}
