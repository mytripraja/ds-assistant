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
   const check=await fetch('/api/status',{headers:{'X-DS':'1',Authorization:'Bearer '+token}})
   if(!check.ok){info.textContent='Owner access denied. Check the Google account.';return}
   sessionStorage.dsToken=token
   location.replace('/')
  }catch(e){info.textContent='Sign-in failed. '+(e.code||'Check your connection.')}
  finally{button.disabled=false}
 }
}
start().catch(()=>info.textContent='Unable to load sign-in settings.')
