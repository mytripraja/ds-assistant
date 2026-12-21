import {pipeline,env} from './transformers.min.js'
env.allowLocalModels=true
env.allowRemoteModels=false
env.localModelPath=new URL('./',self.location.href).href
env.useBrowserCache=false
env.backends.onnx.wasm.wasmPaths=env.localModelPath
env.backends.onnx.wasm.numThreads=1
const originalFetch=self.fetch.bind(self)
self.fetch=async(input,options)=>{
 const url=new URL(input.url||input,self.location.href)
 if(url.origin!==location.origin||!url.pathname.startsWith('/voice-v1/'))throw Error('Local models only')
 if(url.pathname.endsWith('/decoder_model_merged_quantized.onnx')){
  const parts=[]
  for(const suffix of ['aa','ab','ac']){
   const r=await originalFetch(new URL('decoder-'+suffix,url))
   if(!r.ok)throw Error('Missing decoder')
   parts.push(await r.arrayBuffer())
  }
  const blob=new Blob(parts)
  return new Response(blob,{headers:{'Content-Length':String(blob.size)}})
 }
 return originalFetch(input,options)
}
let asr
self.onmessage=async e=>{
 try{
  asr??=await pipeline('automatic-speech-recognition','model',{device:'wasm',dtype:'q8'})
  if(!e.data.audio)return postMessage({ready:true})
  const {audio,lang}=e.data
  const result=await asr(audio,{task:'transcribe',...(lang==='auto'?{}:{language:lang}),max_new_tokens:120,do_sample:false})
  postMessage({text:result.text.trim()})
 }catch(e){postMessage({error:e.message})}
}
