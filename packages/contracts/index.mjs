import tools from './dsTools.json' with {type:'json'}
export {tools}
export function validated(name,args){
 const schema=tools.find(t=>t.function.name===name)?.function.parameters
 if(typeof args==='string')args=JSON.parse(args)
 if(!schema||!args||typeof args!=='object'||Array.isArray(args)||schema.required.some(k=>!Object.hasOwn(args,k)))throw Error('Invalid call')
 for(const [key,value] of Object.entries(args)){
  const rule=schema.properties[key]
  if(!Object.hasOwn(schema.properties,key)||typeof value!==rule.type||rule.enum&&!rule.enum.includes(value))throw Error('Invalid argument')
  if(typeof value==='string'&&(value.length>850||schema.required.includes(key)&&!value.trim()))throw Error('Invalid text')
  if(key==='date'&&(!/^\d{4}-\d\d-\d\d$/.test(value)||new Date(value).toISOString().slice(0,10)!==value))throw Error('Invalid date')
  if(key==='time'&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))throw Error('Invalid time')
 }
 return {name,args}
}
