// Run: npx deno test --allow-read --allow-write --allow-env tests/assistant-edge.test.ts
const sourceUrl=new URL('../supabase/functions/portal-assistant/index.ts',import.meta.url);
const original=await Deno.readTextFile(sourceUrl);
const work=await Deno.makeTempDir({prefix:'cdl-assistant-tests-'});
const stub=new URL('./fixtures/supabase-stub.ts',import.meta.url).href;
const core=new URL('../assistant/core.mjs',import.meta.url).href;
const engine=new URL('../kpis/recommendation-engine.mjs',import.meta.url).href;
const local=original.replace('https://esm.sh/@supabase/supabase-js@2.49.4',stub).replace('../../../assistant/core.mjs',core).replace('../../../kpis/recommendation-engine.mjs',engine).replace('../../../assistant/kpi-scope.mjs',new URL('../assistant/kpi-scope.mjs',import.meta.url).href).replace('../../../kpis/calculations.mjs',new URL('../kpis/calculations.mjs',import.meta.url).href).replace('Deno.serve(async (req:Request)=>{','export async function handler(req:Request){').replace(/\}\);\s*$/,'}');
await Deno.writeTextFile(work+'/handler.ts',local);
const {handler}=await import('file://'+work+'/handler.ts');
await Deno.remove(work,{recursive:true});
const assert=(v:unknown,msg:string)=>{if(!v)throw new Error(msg)};
let active=true,allowed=true,authValid=true,apiCalls=0;let lastInput:any;const writes:any[]=[],reads:any[]=[];
const tables:Record<string,any[]>={demands:[{id:'d1',protocol:'D-1',description:'Revisar contrato',status:'Em andamento',deadline:'2020-01-01',active:true}],ideas:[],purchase_requests:[],obz_centers:[{id:'c1',name:'Serviços',fiscal_year:2027,status:'draft'}],obz_lines:[{id:'l1',center_id:'c1',description:'Auditoria',category:'expense',months:[100,200],justification:'Base histórica'}],kpi_records:[]};
(globalThis as any).__fakeDB={auth:{getUser:async()=>({data:{user:authValid?{id:'u1'}:null},error:null})},rpc:async()=>({data:allowed,error:null}),from:(table:string)=>{const b:any={select:(fields:string)=>{reads.push([table,fields]);return b},eq:()=>b,order:()=>b,range:async(start:number,end:number)=>({data:(tables[table]||[]).slice(start,end+1),count:(tables[table]||[]).length,error:null}),maybeSingle:async()=>({data:table==='kpi_records'?tables.kpi_records[0]||null:{active,role:'collaborator'},error:null}),insert:async(v:any)=>{writes.push({table,v});return{error:null}}};return b}};
(globalThis as any).fetch=async (_url:string,options:any)=>{apiCalls++;const request=JSON.parse(options.body);lastInput=JSON.parse(request.input);assert(request.store===false,'provider storage disabled');return new Response(JSON.stringify({status:'completed',model:'test',usage:{input_tokens:100,output_tokens:50},output:[{content:[{type:'output_text',text:JSON.stringify({answer:'Há uma demanda atrasada.',sourceIds:['demandas:resumo','external-invalid'],missing:[],fields:[{name:'description',value:'Revisar contrato'},{name:'status',value:'Concluído'},{name:'owner_id',value:'unauthorized'}]})}]}]}))};
const query={module:'demandas',mode:'consultar',question:'Resuma as demandas',year:2027,month:null};
const req=(body:any,auth=true)=>new Request('http://test',{method:'POST',headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer fake'}:{})},body:JSON.stringify(body)});
Deno.test('edge valida sessão e perfil antes de ler dados',async()=>{let r=await handler(req(query,false));assert(r.status===401,'anonymous denied');authValid=false;r=await handler(req(query));assert(r.status===401,'invalid denied');authValid=true;active=false;r=await handler(req(query));assert(r.status===403,'inactive denied');active=true;assert(reads.every(x=>x[0]==='profiles'),'no operational data read');});
Deno.test('sem chave há resumo factual sem chamadas ao provedor',async()=>{Deno.env.delete('OPENAI_API_KEY');const r=await handler(req(query)),out=await r.json();assert(r.status===200&&!out.available,'fallback');assert(out.sources[0].atrasadas===1,'computed overdue');assert(apiCalls===0,'no API cost');});
Deno.test('IA consulta fontes e registra uso sem alterar módulos',async()=>{Deno.env.set('OPENAI_API_KEY','qa-fake');const r=await handler(req({...query,mode:'criar'})),out=await r.json();assert(r.status===200,'success');assert(out.draft.description==='Revisar contrato','draft retained');assert(!out.draft.status&&!out.draft.owner_id,'unauthorized fields removed');assert(out.sources.length===1,'only real citations retained');assert(writes.length===1&&writes[0].table==='portal_assistant_runs','no operational write');assert(!reads.some(x=>x[1].includes('email')),'no email to AI');});
Deno.test('limite diário e rubrica não autorizada impedem análise',async()=>{allowed=false;let r=await handler(req(query));assert(r.status===429,'quota enforced');allowed=true;r=await handler(req({...query,module:'obz',mode:'criar',centerId:'c1',lineId:'other'}));assert(r.status===422,'invalid line denied');assert(apiCalls===1,'no extra provider calls');});

Deno.test('KPI foca indicador autorizado e sinaliza prévia sem gravar realizado',async()=>{
 const monthly=Array.from({length:12},()=>[30,null]);
 tables.kpi_records=[{id:'a',payload:{id:'a',name:'SPC Margem',unit:'%',pol:'up',years:{2027:monthly}}},{id:'b',payload:{id:'b',name:'Outro serviço',years:{2027:monthly}}}];
 const preview=monthly.map(x=>[...x]);preview[0][1]=25;
 const out=await handler(req({...query,module:'kpis',kpiFocus:'current',indicatorId:'a',month:0,liveRows:preview}));
 // Provider fixture cites a demand, so handler can reject it; inspect the actual model input instead.
 assert([200,502].includes(out.status),'request reached provider');
 assert(lastInput.evidence.some((x:any)=>x.id==='kpi:a'),'current indicator included');
 assert(!lastInput.evidence.some((x:any)=>x.id==='kpi:b'),'other service excluded');
 assert(lastInput.scope.warnings.some((x:string)=>x.includes('PRÉVIA')),'unsaved warning');
 assert(tables.kpi_records[0].payload.years[2027][0][1]===null,'saved data untouched');
 const denied=await handler(req({...query,module:'kpis',kpiFocus:'current',indicatorId:'outside'}));assert(denied.status===422,'no fallback to whole portfolio');
});

Deno.test('instrução de lançamento vem do manual sem custo de modelo e sem gravar KPI',async()=>{
 const beforeCalls=apiCalls,beforeWrites=writes.length;
 const r=await handler(req({...query,module:'kpis',mode:'ajuda',question:'Como lançar o dado realizado do indicador?',kpiFocus:'current',indicatorId:'a',month:0})),out=await r.json();
 assert(r.status===200&&out.kind==='manual','manual response');assert(out.answer.includes('Séries e lançamento')&&out.answer.includes('Salvar série'),'exact UI procedure');
 assert(out.answer.includes('acesso atual é de consulta'),'permission from database');assert(apiCalls===beforeCalls,'no model cost');
 assert(writes.slice(beforeWrites).every(x=>x.table==='portal_assistant_runs'),'only audit written');assert(out.sources[0].id==='manual:kpis-lancar','versioned source');
});
Deno.test('pergunta operacional funciona também em Consultar; API não vira rota inventada',async()=>{
 let r=await handler(req({...query,module:'kpis',mode:'consultar',question:'Como preencher o realizado do KPI?'})),out=await r.json();assert(out.kind==='manual'&&out.answer.includes('Salvar série'),'procedural intent');
 r=await handler(req({...query,module:'kpis',mode:'ajuda',question:'Como lançar por API?'}));out=await r.json();assert(out.answer.includes('endpoint dedicado')&&out.answer.includes('conectar outro sistema'),'API ambiguity clarified');
});
