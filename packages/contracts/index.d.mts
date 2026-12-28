export type RecordModule = 'tasks'|'planner'|'notes'|'domains'|'vehicle'|'rent'|'solar'|'billing'
export type VaultRef = { id:string; module:RecordModule|'routines'; title:string; date?:string; time?:string }
export type DSCall =
 | {name:'get_records';args:{module:RecordModule|'all';query?:string;date?:string}}
 | {name:'propose_task_reminder';args:{title:string;date:string;time?:string;module:Exclude<RecordModule,'planner'|'notes'>;sync_google_calendar?:boolean;notes?:string}}
 | {name:'propose_planner_event';args:{event_name:string;date:string;time?:string;notes?:string}}
 | {name:'propose_note';args:{content:string;date?:string;permanent:boolean}}
export declare function validated(name:string,args:unknown):DSCall
export declare const tools:ReadonlyArray<{type:'function';function:{name:DSCall['name'];description:string;parameters:object}}>
