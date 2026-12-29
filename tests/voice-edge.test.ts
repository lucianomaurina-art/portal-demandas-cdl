const original=await Deno.readTextFile(new URL('../supabase/functions/portal-voice/index.ts',import.meta.url));
const work=await Deno.makeTempDir({prefix:'cdl-voice-tests-'}),stub=new URL('./fixtures/supabase-stub.ts',import.meta.url).href;
await Deno.writeTextFile(work+'/voice.ts',original.replace('https://esm.sh/@supabase/supabase-js@2.49.4',stub).replace('Deno.serve(async(req:Request)=>{','export async function handler(req:Request){').replace(/\}\);\s*$/,'}'));
const {handler}=await import('file://'+work+'/voice.ts');await Deno.remove(work,{recursive:true});
const assert=(value:unknown,message:string)=>{if(!value)throw new Error(message)};
let active=true,valid=true,quota=true,calls=0,reserves=0,providerStatus=200,transcript='Preciso de um relatório do SPC.';const audits:any[]=[];
(globalThis as any).__fakeDB={auth:{getUser:async()=>({data:{user:valid?{id:'u1'}:null},error:null})},from:()=>({select(){return this},eq(){return this},maybeSingle:async()=>({data:{active},error:null}),insert:async(v:any)=>{audits.push(v);return{error:null}}}),rpc:async()=>{reserves++;return{data:quota,error:null}}};
(globalThis as any).fetch=async(url:string,options:any)=>{calls++;assert(url==='https://api.openai.com/v1/audio/transcriptions','only transcription provider');assert(options.body.get('model')==='gpt-transcribe','current model');assert(options.body.get('languages[]')==='pt','Portuguese hint');assert(options.body.get('file') instanceof File,'file uploaded');assert(options.headers.Authorization==='Bearer qa-fake','secret server-side');return new Response(JSON.stringify({text:transcript,usage:{input_tokens:10,output_tokens:20}}),{status:providerStatus})};
function request({auth=true,type='audio/webm',seconds='2',size=200,module='kpis'}={}){const body=new FormData();body.set('audio',new File(['x'.repeat(size)],'audio.webm',{type}));body.set('seconds',seconds);body.set('module',module);return new Request('http://test',{method:'POST',headers:auth?{Authorization:'Bearer fake'}:{},body})}
Deno.env.set('OPENAI_API_KEY','qa-fake');
Deno.test('voz exige sessão e perfil ativo antes de usar créditos',async()=>{
 assert((await handler(request({auth:false}))).status===401,'anonymous denied');valid=false;assert((await handler(request())).status===401,'invalid session');valid=true;active=false;assert((await handler(request())).status===403,'inactive denied');active=true;assert(calls===0&&reserves===0,'no provider and no quota used');
});
Deno.test('áudio inválido, longo ou grande é rejeitado antes do provedor',async()=>{
 for(const opts of [{type:'text/plain'},{seconds:'999'},{size:2*1024*1024+1},{module:'outside'}])assert([413,422].includes((await handler(request(opts))).status),'invalid rejected');
 assert(calls===0,'no provider call');
});
Deno.test('cota diária impede transcrição e resultado não vira cadastro',async()=>{
 quota=false;assert((await handler(request())).status===429,'quota blocked');quota=true;
 const result=await handler(request()),body=await result.json();assert(result.status===200&&body.text===transcript,'transcript returned');assert(calls===1,'one transcription');assert(audits.length===1,'usage logged');assert(!JSON.stringify(audits).includes(transcript),'transcript not stored');assert(audits[0].model==='gpt-transcribe','model audited');
});
Deno.test('erro do provedor, fala vazia e texto longo não chegam como comando',async()=>{
 providerStatus=429;assert((await handler(request())).status===502,'credits error');providerStatus=200;transcript='';assert((await handler(request())).status===422,'empty rejected');transcript='a'.repeat(2001);assert((await handler(request())).status===422,'long rejected');assert(audits.length===1,'failed results not stored');
});
Deno.test('tamanho real do corpo é limitado sem Content-Length',async()=>{
 const req=new Request('http://test',{method:'POST',headers:{Authorization:'Bearer fake','Content-Type':'multipart/form-data; boundary=test'},body:new Uint8Array(2*1024*1024+32769)});
 assert((await handler(req)).status===413,'actual bytes capped');
});
