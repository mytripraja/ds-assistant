import {initializeApp} from 'firebase/app'
import {initializeAuth,inMemoryPersistence,browserPopupRedirectResolver,GoogleAuthProvider,signInWithPopup} from 'firebase/auth'
const info=document.querySelector('p'),button=document.querySelector('button')
async function start(){
 const {apiKey,configured}=await (await fetch('/api/config')).json()
 if(!apiKey||!configured){info.textContent='Set FIREBASE_WEB_KEY and OWNER_EMAIL on the Cloudflare Worker first.';return}
 const projectId='ds-assistant-e0cda'
 const app=initializeApp({apiKey,projectId,authDomain:projectId+'.firebaseapp.com'})
 const auth=initializeAuth(app,{persistence:inMemoryPersistence,popupRedirectResolver:browserPopupRedirectResolver})
 button.disabled=false
 button.onclick=async()=>{
  try{
   button.disabled=true
   const {user}=await signInWithPopup(auth,new GoogleAuthProvider())
   const token=await user.getIdToken()
   const pages=location.hostname==='assistant.deepusiva.com'
   const check=await fetch(pages?'/api/session':'/api/status',{method:pages?'POST':'GET',cache:'no-store',headers:{'X-DS':'1',Authorization:'Bearer '+token}})
   if(!check.ok){info.textContent='Owner access denied. Check the Google account.';return}
   if(pages){
    sessionStorage.removeItem('dsToken')
    const verified=await fetch('/api/status',{cache:'no-store',headers:{'X-DS':'1'}})
    if(!verified.ok){info.textContent='The session could not be saved. Allow site cookies for assistant.deepusiva.com and retry.';return}
   }else sessionStorage.dsToken=token
   location.replace('/#devices')
  }catch(e){info.textContent=e.code==='auth/popup-blocked'?'Allow pop-ups for this site and retry.':'Sign-in failed. '+(e.code||'Check your connection.')}
  finally{button.disabled=false}
 }
}
start().catch(()=>info.textContent='Unable to load sign-in settings.')
