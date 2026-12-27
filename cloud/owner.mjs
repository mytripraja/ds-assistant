// Loaded only on trusted browsers. Firebase manages credential rotation.
import {initializeApp} from 'firebase/app'
import {initializeAuth,browserLocalPersistence,signOut} from 'firebase/auth'
let ready
async function getAuth(){
 const {apiKey,configured}=await (await fetch('/api/config',{cache:'no-store'})).json()
 if(!configured||!apiKey)throw Error('Owner setup required')
 const projectId='ds-assistant-e0cda'
 const auth=initializeAuth(initializeApp({apiKey,projectId,authDomain:projectId+'.firebaseapp.com'}),{persistence:browserLocalPersistence})
 await auth.authStateReady()
 return auth
}
export async function restore(){
 const uid=localStorage.dsTrustedOwner
 if(!uid)return false
 const auth=await (ready??=getAuth().catch(e=>{ready=null;throw e}))
 const user=auth.currentUser
 if(!user||uid!==user.uid)return false
 const token=await user.getIdToken(true)
 if(localStorage.dsTrustedOwner!==uid)return false
 const result=await fetch('/api/session',{method:'POST',headers:{'X-DS':'1',Authorization:'Bearer '+token},redirect:'error',cache:'no-store'})
 return result.ok
}
export async function forget(){
 const auth=await (ready??=getAuth())
 await signOut(auth)
 localStorage.removeItem('dsTrustedOwner')
}
