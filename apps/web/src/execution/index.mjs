export async function verifyRecord(same){
 const deadline=Date.now()+15000
 while(syncBusy&&!locked&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,100))
 if(!await syncNow()||locked)throw Error(syncDetail||'Sync still pending. Finish any active recording or edit, then retry in Devices.')
 try{
 const {etag,payload}=await api('vault')
 if(!etag||!payload||locked)throw Error('Missing receipt.')
 const snapshot=await decryptCloud(await sealKey(syncRoot,un64(payload.salt)),payload)
 if(!snapshot.records.some(same))throw Error('Vault does not contain the saved record.')
 }catch(e){
  diagnostic(e.endpoint||e.status?'Verify save':'Verify save · GET /api/vault · HTTP 200',e)
  statusText('Sync incomplete · open Devices')
  throw Error(syncDetail)
 }
 return 'confirmed'
}
