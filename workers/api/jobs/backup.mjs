// Only the authenticated encrypted envelope may leave the vault.
// Optional private object binding. Never send to an arbitrary URL.
export async function archive(bucket,read,now=new Date()){
 if(!bucket)return
 const key='ds-vault/'+now.toISOString().slice(0,10)+'.json'
 if(await bucket.head(key))return
 const row=await read()
 if(!row)return
 const {iv,salt,cipher}=JSON.parse(row.data)
 if(![iv,salt,cipher].every(v=>typeof v==='string'&&/^[A-Za-z0-9+/]+=*$/.test(v)))throw Error('Invalid encrypted backup')
 const saved=await bucket.put(key,JSON.stringify({iv,salt,cipher}),{onlyIf:{etagDoesNotMatch:'*'}})
 if(!saved?.etag&&!await bucket.head(key))throw Error('Backup missing receipt')
}
