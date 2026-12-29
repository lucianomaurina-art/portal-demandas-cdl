import test from 'node:test';
import assert from 'node:assert/strict';
import {attachVoice} from '../assistant/voice.mjs';
const tick=()=>new Promise(r=>setImmediate(r));
function setup({permission,invoke,auth,supported=true}={}){
 const elements=new Map(),listeners={},spoken=[];let now=0,captures=0,stops=0,busy=false,rec,reads=0;
 const el=()=>({hidden:false,disabled:false,value:'',textContent:'',children:[],setAttribute(k,v){this[k]=v},append(x){this.children.push(x)},focus(){this.focused=true},dispatchEvent(){}});
 const root={getElementById:id=>{if(!elements.has(id))elements.set(id,el());return elements.get(id)}};
 const $=id=>root.getElementById(id);$('module').value='kpis';$('question').value='Pedido escrito.';
 class Recorder{static isTypeSupported(type){return type.includes('webm')}constructor(stream,options){this.state='inactive';this.mimeType=options?.mimeType;rec=this}start(){this.state='recording'}stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['x'.repeat(150)],{type:this.mimeType})});this.onstop?.()}}
 const env={isSecureContext:supported,Date:{now:()=>now},navigator:{mediaDevices:{getUserMedia:async()=>{captures++;if(permission)return permission();return{getTracks:()=>[{stop(){stops++}}]}}}},MediaRecorder:Recorder,Blob,FormData,Event,setInterval:()=>1,clearInterval(){},addEventListener:(k,fn)=>{listeners[k]=fn},document:{createElement:el,addEventListener:(k,fn)=>{listeners[k]=fn}},SpeechSynthesisUtterance:class{constructor(text){this.text=text}},speechSynthesis:{cancel(){},getVoices:()=>[{lang:'pt-BR'}],speak(u){reads++;spoken.push(u)}}};
 const fakeInvoke=async(name,{body})=>{
  assert.equal(name,'portal-voice');assert.equal(body.get('module'),'kpis');
  return {data:{text:'Analise a margem do SPC.'}};
 };
 const adapter={auth:auth||(async()=>({userId:'u1'})),db:()=>({functions:{invoke:invoke||fakeInvoke}})};

 const voice=attachVoice({root,adapter,isBusy:()=>busy,onLock:x=>{busy=x},env});
 return {$,voice,env,listeners,spoken,start:()=>$("voiceStart").onclick(),finish:async()=>{now=2000;$("voiceStop").onclick();await tick();await tick()},rec:()=>rec,captures:()=>captures,stops:()=>stops,reads:()=>reads,busy:()=>busy};
}
test('voz só captura após clique e acrescenta texto sem enviar mensagem',async()=>{
 const s=setup();assert.equal(s.captures(),0);await s.start();assert.equal(s.busy(),true);assert.equal(s.$('voiceStop').hidden,false);await s.finish();assert.equal(s.$('question').value,'Pedido escrito.\nAnalise a margem do SPC.');assert.equal(s.voice.active(),false);assert.ok(s.stops()>0);assert.match(s.$('voiceStatus').textContent,/Confira/);
});
test('cancelar durante permissão encerra a captura tardia sem transcrever',async()=>{
 let resolve;const s=setup({permission:()=>new Promise(r=>{resolve=r})});const starting=s.start();await tick();s.voice.cancel();resolve({getTracks:()=>[{stop(){}}]});await starting;assert.equal(s.rec(),undefined);assert.equal(s.voice.active(),false);assert.equal(s.$('question').value,'Pedido escrito.');
});
test('cancelar transcrição ignora a resposta atrasada',async()=>{
 let resolve;const s=setup({invoke:()=>new Promise(r=>{resolve=r})});await s.start();await s.finish();s.voice.cancel();resolve({data:{text:'Não aplicar'}});await tick();assert.equal(s.$('question').value,'Pedido escrito.');
});
test('permissão negada e navegador sem suporte mantêm digitação disponível',async()=>{
 const s=setup({permission:async()=>{throw Object.assign(new Error(),{name:'NotAllowedError'})}});await s.start();assert.equal(s.busy(),false);assert.match(s.$('voiceStatus').textContent,/bloqueado/);const u=setup({supported:false});assert.equal(u.$('voiceStart').disabled,true);assert.equal(u.$('question').value,'Pedido escrito.');
});
test('comando longo não é truncado e fica disponível para recuperar',async()=>{
 const s=setup({invoke:async()=>({data:{text:'a'.repeat(2000)}})});await s.start();await s.finish();assert.equal(s.$('question').value,'Pedido escrito.');assert.equal(s.$('voiceRecovery').hidden,false);assert.equal(s.$('voiceTranscript').value.length,2000);
});
test('sair da página libera microfone; leitura é opcional e pode parar',async()=>{
 const s=setup();await s.start();s.env.document.hidden=true;s.listeners.visibilitychange();assert.equal(s.voice.active(),false);assert.ok(s.stops()>0);const bubble={append(b){this.button=b}};s.voice.addReadButton(bubble,'Resposta de teste');assert.equal(s.reads(),0);bubble.button.onclick();assert.equal(s.reads(),1);assert.equal(s.spoken[0].lang,'pt-BR');bubble.button.onclick();assert.equal(bubble.button.textContent,'Ouvir resposta');
});
test('troca de sessão descarta transcrição e não altera pedido',async()=>{
 let actor='u1';const s=setup({auth:async()=>({userId:actor})});await s.start();actor='u2';await s.finish();assert.equal(s.$('question').value,'Pedido escrito.');assert.match(s.$('voiceStatus').textContent,/sessão mudou/);
});
