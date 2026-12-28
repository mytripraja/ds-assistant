export async function commit(snapshot){
let iv=crypto.getRandomValues(bytes(12))
let cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,snapshot)
if(localStorage.ds!==revision)throw Error('Vault changed in another tab. Close duplicate tabs and reload after backing up.')
let record=JSON.stringify({iv:[...iv],cipher:[...bytes(cipher)],salt:[...salt]})
localStorage.ds=record
if(localStorage.ds!==record)throw Error('Vault storage verification failed.')
revision=record
localStorage.removeItem('daybook');planSync();return true
}
