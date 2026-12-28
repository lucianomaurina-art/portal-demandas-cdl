import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const code=readFileSync(new URL('../kpis/store.js',import.meta.url),'utf8');
function setup() {
 let version=1, conflict=false, payload={id:'a',name:'Indicador',years:{}};
 const client={
  auth:{getSession:async()=>({data:{session:{user:{id:'user'}}}}),onAuthStateChange(){}},
  from(table){
   const q={mutation:null, filters:[],select(){return q},eq(key,value){q.filters.push([key,value]);return q},order(){return q},
    update(value){q.mutation=value;return q},insert(value){q.mutation=value;return q},
    async single(){return table==='profiles'?{data:{active:true,role:'admin'}}:{data:{payload:{obz:[]}}}},
    async maybeSingle(){if(conflict||q.filters.some(([k,v])=>k==='version'&&v!==version))return {data:null};version++;payload=q.mutation.payload;return {data:{id:'a',version,owner_id:null}}},
    then(resolve,reject){const data=table==='kpi_records'?[{id:'a',payload,version,owner_id:null}]:[];return Promise.resolve({data}).then(resolve,reject)}
   };return q;
  },rpc:async()=>({data:[]})
 };
 const window={CDL_CONFIG:{},supabase:{createClient:()=>client}};
 runInNewContext(code,{window,document:{}});
 return {store:window.KpiStore,forceConflict:()=>{conflict=true},version:()=>version};
}
test('gravações sucessivas usam a revisão retornada pelo banco',async()=>{
 const {store,version}=setup();await store.boot();
 await store.save({id:'a',name:'Primeira'});await store.save({id:'a',name:'Segunda'});
 assert.equal(version(),3);
});
test('conflito exige recarregar e não confirma uma gravação perdida',async()=>{
 const {store,forceConflict,version}=setup();await store.boot();forceConflict();
 await assert.rejects(store.save({id:'a',name:'Outra edição'}),/mudou em outro acesso/);
 assert.equal(version(),1);
});
