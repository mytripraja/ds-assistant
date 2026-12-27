import {initializeApp} from 'firebase/app'
import {initializeAuth,inMemoryPersistence,browserLocalPersistence,setPersistence,signOut,browserPopupRedirectResolver,GoogleAuthProvider,signInWithPopup} from 'firebase/auth'
const info=document.querySelector('p'),button=document.querySelector('button')
async function start(){
 const {apiKey,configured}=await (await fetch('/api/config')).json()
 if(apiKey&&!configured){info.textContent='Check OWNER_EMAIL in the ds-assistant Worker. Enter only one Google email address without quotes or extra text.';return}
 if(!apiKey){info.textContent='Set FIREBASE_WEB_KEY and OWNER_EMAIL on the Cloudflare Worker first.';return}
 const projectId='ds-assistant-e0cda'
 const app=initializeApp({apiKey,projectId,authDomain:projectId+'.firebaseapp.com'})
 const trust=document.querySelector('#trust')
 trust.disabled=location.hostname!=='assistant.deepusiva.com'
 trust.checked=!trust.disabled&&!!localStorage.dsTrustedOwner
 const auth=initializeAuth(app,{persistence:trust.checked?browserLocalPersistence:inMemoryPersistence,popupRedirectResolver:browserPopupRedirectResolver})
 await auth.authStateReady()
 if(auth.currentUser&&auth.currentUser.uid===localStorage.dsTrustedOwner){
  info.textContent='This device remembers your DS sign-in. Continue with Google to replace it.'
 }
 button.disabled=false
 button.onclick=async()=>{
  try{
   button.disabled=true
   info.textContent='Choose the owner Google account…'
   const provider=new GoogleAuthProvider()
   provider.setCustomParameters({prompt:'select_account'})
   const {user}=await signInWithPopup(auth,provider)
   info.textContent='Verifying your Google sign-in…'
   const token=await user.getIdToken()
   const pages=location.hostname==='assistant.deepusiva.com'
   const check=await fetch(pages?'/api/session':'/api/status',{method:pages?'POST':'GET',cache:'no-store',headers:{'X-DS':'1',Authorization:'Bearer '+token}})
   if(!check.ok){
    await signOut(auth)
    localStorage.removeItem('dsTrustedOwner')
    const {code}=await check.json().catch(()=>({}))
    const messages={
     wrong_account:'Google verified '+user.email+' but it does not match OWNER_EMAIL. Choose another account or check the ds-assistant Worker setting.',
     owner_setup:'Set OWNER_EMAIL to one plain Google email address in the ds-assistant Worker.',
     unverified_google:'Choose a verified Google account.',
     expired:'The Google session expired. Please sign in again.',
     missing_token:'DS did not receive your Google session. Reload and try again.',
     verification_unavailable:'DS could not reach Google verification. Try again shortly.',
     invalid_token:'Firebase could not validate this session. Please sign in again.'
    }
    info.textContent=messages[code]||'DS sign-in service error ('+check.status+'). Try again shortly.'
    return
   }
   if(pages){
    if(trust.checked){
     await setPersistence(auth,browserLocalPersistence)
     localStorage.dsTrustedOwner=user.uid
    }else{
     await signOut(auth)
     localStorage.removeItem('dsTrustedOwner')
    }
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
