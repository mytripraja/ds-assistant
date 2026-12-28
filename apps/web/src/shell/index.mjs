// One review per screen. Never carry consent across navigation, edits or lock.
let pending
export function cancelReview(){pending?.(false)}
export function review(message){
 if(locked||pending)return Promise.resolve(false)
 return new Promise(resolve=>{
  const view=page,thread=threadId,version=revision
  const panel=document.createElement('section')
  panel.id='ds-review'
  panel.className='card'
  panel.setAttribute('aria-label','Review request')
  panel.style.cssText='position:fixed;z-index:10000;bottom:1rem;left:50%;transform:translateX(-50%);width:min(92vw,36rem);max-height:50dvh;overflow:auto;background:var(--panel,#20253a);color:var(--text,#fff);padding:16px;box-shadow:0 8px 40px #0006;border-radius:16px'
  const details=document.createElement('p')
  details.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:28dvh;overflow:auto'
  details.textContent=message
  panel.append(details)
  const escape=e=>{if(e.key==='Escape')finish(false)}
  const hide=()=>{if(document.hidden)finish(false)}
  const finish=ok=>{
   if(pending!==finish)return
   pending=null
   panel.remove()
   document.removeEventListener('keydown',escape)
   document.removeEventListener('visibilitychange',hide)
   document.removeEventListener('input',cancelReview)
   resolve(ok&&!locked&&view===page&&thread===threadId&&version===revision)
  }
  pending=finish
  for(const label of ['Confirm','Cancel']){
   const b=document.createElement('button')
   b.type='button';b.textContent=label;b.onclick=()=>finish(label==='Confirm')
   panel.append(b)
  }
  document.addEventListener('input',cancelReview)
  document.addEventListener('keydown',escape)
  document.addEventListener('visibilitychange',hide)
  document.body.append(panel)
  panel.querySelector('button:last-child').focus({preventScroll:true})
 })
}
