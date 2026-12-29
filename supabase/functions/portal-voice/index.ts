import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.4';
const headers={'Access-Control-Allow-Origin':'https://lucianomaurina-art.github.io','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS','Content-Type':'application/json','Cache-Control':'no-store'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
const MAX_AUDIO=2*1024*1024,MAX_REQUEST=MAX_AUDIO+32768;
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'Método não permitido.'},405);
 try{
  const auth=req.headers.get('authorization')||'';if(!auth.startsWith('Bearer '))return reply({error:'Entre no portal para usar o microfone.'},401);
  const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});
  const {data:{user},error}=await db.auth.getUser(auth.slice(7));if(error||!user)return reply({error:'Sessão inválida. Entre novamente.'},401);
  const profile=await db.from('profiles').select('active').eq('id',user.id).maybeSingle();if(!profile.data?.active)return reply({error:'Acesso interno inativo.'},403);
  const key=Deno.env.get('OPENAI_API_KEY');if(!key)return reply({error:'A transcrição aguarda a chave de IA.'},503);
  if(!req.headers.get('content-type')?.startsWith('multipart/form-data'))return reply({error:'Envie uma gravação de áudio.'},415);
  if(Number(req.headers.get('content-length')||0)>MAX_REQUEST)return reply({error:'Gravação muito grande. Grave um pedido mais curto.'},413);
  // Bound actual bytes as well as Content-Length (which clients can omit).
  const reader=req.body?.getReader();if(!reader)return reply({error:'Gravação vazia.'},422);
  const chunks:Uint8Array[]=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_REQUEST){await reader.cancel();return reply({error:'Gravação muito grande. Grave um pedido mais curto.'},413)}chunks.push(value)}
  const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
  let form:FormData;try{form=await new Request('http://internal',{method:'POST',headers:{'Content-Type':req.headers.get('content-type')!},body:bytes}).formData()}catch{return reply({error:'Formato de gravação inválido.'},422)}
  const file=form.get('audio'),seconds=Number(form.get('seconds')),module=String(form.get('module')||'todos');
  const extensions:Record<string,string>={'audio/webm':'webm','video/webm':'webm','audio/mp4':'mp4','video/mp4':'mp4','audio/ogg':'ogg','audio/wav':'wav','audio/x-wav':'wav','audio/mpeg':'mp3'};
  if(!(file instanceof File)||file.size<100||file.size>MAX_AUDIO||!extensions[file.type.split(';')[0]]||!Number.isFinite(seconds)||seconds<0.5||seconds>91)return reply({error:'Grave entre 1 e 90 segundos de áudio (até 2 MB).'},422);
  if(!['todos','demandas','ideias','compras','obz','kpis'].includes(module))return reply({error:'Módulo inválido.'},422);
  const quota=await db.rpc('reserve_portal_assistant',{p_ai:true});if(quota.error||!quota.data)return reply({error:'Limite diário da IA atingido. Você pode continuar digitando.'},429);
  const body=new FormData();body.set('file',file,'comando.'+extensions[file.type.split(';')[0]]);body.set('model',Deno.env.get('PORTAL_TRANSCRIPTION_MODEL')||'gpt-transcribe');body.set('response_format','json');body.append('languages[]','pt');
  const result=await fetch('https://api.openai.com/v1/audio/transcriptions',{method:'POST',headers:{Authorization:'Bearer '+key},body,signal:AbortSignal.timeout(45000)});
  if(!result.ok)return reply({error:result.status===429?'Não foi possível transcrever. Confira os créditos ou tente mais tarde.':'A IA não conseguiu transcrever este áudio. Tente novamente ou digite o pedido.'},502);
  const output=await result.json(),text=typeof output.text==='string'?output.text.trim():'';
  if(!text)return reply({error:'Não identifiquei uma fala. Tente novamente mais perto do microfone.'},422);
  if(text.length>2000)return reply({error:'A fala ultrapassou o tamanho do pedido. Grave em partes menores.'},422);
  // Audit usage only. Neither audio nor transcript is persisted by this function.
  const audit=await db.from('portal_assistant_runs').insert({id:crypto.randomUUID(),user_id:user.id,module,mode:'ajuda',question:'[Transcrição de comando de voz — '+Math.ceil(seconds)+' segundos]',draft:null,source_ids:[],model:Deno.env.get('PORTAL_TRANSCRIPTION_MODEL')||'gpt-transcribe',input_tokens:output.usage?.input_tokens||0,output_tokens:output.usage?.output_tokens||0});
  if(audit.error)return reply({error:'Não foi possível registrar o uso da transcrição. Tente novamente.'},500);
  return reply({text});
 }catch(error){return reply({error:error instanceof Error&&['TimeoutError','AbortError'].includes(error.name)?'A transcrição demorou demais. Tente um pedido mais curto.':'Não foi possível transcrever. Tente novamente ou digite o pedido.'},500)}
});
