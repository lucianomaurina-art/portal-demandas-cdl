import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const code=readFileSync(new URL('../kpis/store.js',import.meta.url),'utf8');
function setup() {
 let batchArgs=null;let version=1, conflict=false, payload={id:'a',name:'Indicador',years:{}};
 const client={
  auth:{getSession:async()=>({data:{session:{user:{id:'user'}}}}),onAuthStateChange(){}},
  from(table){
   const q={mutation:null, filters:[],select(){return q},eq(key,value){q.filters.push([key,value]);return q},order(){return q},
    update(value){q.mutation=value;return q},insert(value){q.mutation=value;return q},
    async single(){return table==='profiles'?{data:{active:true,role:'admin'}}:{data:{payload:{obz:[]}}}},
    async maybeSingle(){if(conflict||q.filters.some(([k,v])=>k==='version'&&v!==version))return {data:null};version++;payload=q.mutation.payload;return {data:{id:'a',version,owner_id:null}}},
    then(resolve,reject){const data=table==='kpi_records'?[{id:'a',payload,version,owner_id:null}]:[];return Promise.resolve({data}).then(resolve,reject)}
   };return q;
  },rpc:async(name,args)=>{batchArgs=args;if(name!=='save_kpi_entries')return{data:[]};if(conflict)return{error:{message:'Conflito de versão'}};version++;return{data:[{id:'a',version,owner_id:null,payload}]}}
 };
 const window={CDL_CONFIG:{},supabase:{createClient:()=>client}};
 runInNewContext(code,{window,document:{}});
 return {store:window.KpiStore,forceConflict:()=>{conflict=true},version:()=>version,batchArgs:()=>batchArgs};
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

test('lançamento rápido envia a competência e a versão e usa a nova revisão depois',async()=>{const s=setup();await s.store.boot();await s.store.saveEntries([{id:'a',actual:0}],2027,0);assert.equal(s.batchArgs().p_month,0);assert.equal(s.batchArgs().p_entries[0].actual,0);assert.equal(s.batchArgs().p_entries[0].version,1);await s.store.save({id:'a',name:'Após lote'});assert.equal(s.version(),3)});
test('conflito no lote não confirma a gravação nem mantém a tela travada',async()=>{const s=setup();await s.store.boot();s.forceConflict();await assert.rejects(s.store.saveEntries([{id:'a',actual:1}],2027,0),/Conflito/);assert.equal(s.version(),1);assert.equal((await s.store.saveEntries([],2027,0)).length,0)});
