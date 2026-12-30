import assert from 'node:assert/strict'
import app from '../cloud/pages.mjs'
const origin='https://assistant.deepusiva.com'
const call=(query,cookie='')=>app.fetch(new Request(origin+'/api/search',{method:'POST',headers:{Origin:origin,Cookie:cookie,'X-DS':'1'},body:JSON.stringify({query})}),{})
let hits=0
global.fetch=async(url,opts)=>{
 if(url.endsWith('/api/status'))return Response.json({})
 hits++
 assert(!opts.headers.Authorization)
 assert(url.includes('solar%20%26%20wind'))
 if(url.includes('wikipedia'))return new Response('',{status:503})
 return new Response('<channel><item><title>Sun &amp; Wind</title><link>https://news.google.com/rss/articles/test</link></item><item><title>bad</title><link>javascript:bad</link></item></channel>')
}
assert.equal((await call('private')).status,401)
assert.equal((await call('','__Host-ds=test')).status,400)
assert.equal(hits,0)
const data=await (await call('solar & wind','__Host-ds=test')).json()
assert.equal(data.news.length,1)
assert.equal(data.news[0].title,'Sun & Wind')
assert.equal(data.wiki,null)
console.log('Search passed')
