import {validated} from '../../../../packages/contracts/index.mjs'
export function allowProposals(text){
 return !/^(?:(?:hey ds|hi|hello)[, ]+)?(?:what|which|when|how|why|who|where|show|list|tell me|explain|do you|are you)\b/i.test(text)&&
 !/\b(?:don't|do not|never|cancel)\b/i.test(text)&&/\b(?:create|add|save|schedule|remind|set|book|plan|note|remember|organize|arrange|put|log|pencil|jot|record|write|register|need to|want to)\b/i.test(text)
}

export function calls(list=[],readOnly=false){
 if(!Array.isArray(list)||list.length>12)throw Error('Invalid tool list')
 return list.map(c=>validated(c.name,c.args)).filter(c=>!readOnly||c.name==='get_records')
}
