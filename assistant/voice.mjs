/** Voice input is a draft: it never submits a chat message or a portal form. */
export function attachVoice({root,adapter,isBusy,onLock,env=window}){
 const $=id=>root.getElementById(id),mic=$('voiceStart'),stop=$('voiceStop'),cancel=$('voiceCancel'),status=$('voiceStatus'),question=$('question');
 let recording=null,stream=null,timer=null,chunks=[],size=0,startAt=0,phase='idle',generation=0;
 const supported=Boolean(env.isSecureContext&&env.navigator?.mediaDevices?.getUserMedia&&env.MediaRecorder);
 function cleanup(){if(timer)env.clearInterval(timer);timer=null;stream?.getTracks().forEach(t=>t.stop());stream=null;recording=null;chunks=[];size=0}
 function state(next,message){phase=next;status.textContent=message||'';mic.hidden=next!=='idle';mic.disabled=!supported||isBusy();stop.hidden=next!=='recording';cancel.hidden=next==='idle';onLock(next!=='idle');}
 function abort(message='Gravação cancelada. Seu texto foi mantido.'){
  if(phase==='idle')return;
  generation++;const rec=recording;if(rec){rec.onstop=null;rec.ondataavailable=null;rec.onerror=null;if(rec.state!=='inactive')try{rec.stop()}catch{}}
  cleanup();state('idle',message);
 }
 function finish(){if(phase!=='recording')return;state('processing','Transcrevendo sua fala…');if(timer)env.clearInterval(timer);timer=null;if(recording?.state!=='inactive')recording.stop();stream?.getTracks().forEach(t=>t.stop())}
 async function start(){
  if(phase!=='idle'||isBusy()||!supported)return;
  const token=++generation;let recordingUser;
  state('permission','Aguardando permissão do microfone…');
  try{
   const auth=await adapter.auth();if(token!==generation)return;if(!auth?.userId)throw new Error('Entre no portal com seu usuário para falar com o assistente.');recordingUser=auth.userId;
   // Call microphone capture only after an explicit click, never on panel open.
   const acquired=await env.navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
   if(token!==generation){acquired.getTracks().forEach(t=>t.stop());return}stream=acquired;
   const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus','audio/webm'].find(x=>env.MediaRecorder.isTypeSupported?.(x));
   const rec=new env.MediaRecorder(stream,mime?{mimeType:mime,audioBitsPerSecond:64000}:undefined);recording=rec;chunks=[];size=0;startAt=env.Date.now();
   rec.ondataavailable=event=>{if(token!==generation||!event.data?.size)return;chunks.push(event.data);size+=event.data.size;if(size>2*1024*1024)abort('A gravação ficou grande demais. Grave um pedido mais curto.')};
   rec.onerror=()=>abort('O microfone foi interrompido. Tente novamente.');
   rec.onstop=async()=>{
    if(token!==generation)return;
    const seconds=(env.Date.now()-startAt)/1000,blob=new env.Blob(chunks,{type:rec.mimeType||mime||'audio/webm'});cleanup();state('processing','Transcrevendo sua fala…');
    try{
     if(seconds<0.5||blob.size<100)throw new Error('Gravação muito curta. Fale seu pedido e depois toque em Concluir.');
     if((await adapter.auth())?.userId!==recordingUser)throw new Error('A sessão mudou. Entre novamente antes de gravar.');
     const data=new env.FormData();const type=blob.type.split(';')[0],extension=type.includes('mp4')?'mp4':type.includes('ogg')?'ogg':'webm';data.set('audio',blob,'comando.'+extension);data.set('seconds',String(Math.min(seconds,90)));data.set('module',$('module').value);
     const result=await adapter.db().functions.invoke('portal-voice',{body:data});if(token!==generation)return;
     if(result.error||result.data?.error){let message=result.data?.error||'Não foi possível transcrever. Tente novamente ou digite.';try{message=(await result.error.context.json()).error||message}catch{}throw new Error(message)}
     if((await adapter.auth())?.userId!==recordingUser||token!==generation)return;
     const text=String(result.data?.text||'').trim();if(!text)throw new Error('Não identifiquei uma fala. Tente novamente.');
     // Append rather than replacing an existing written request. Never truncate a command.
     const combined=[question.value.trim(),text].filter(Boolean).join('\n');
     if(combined.length>2000){$('voiceTranscript').value=text;$('voiceRecovery').hidden=false;throw new Error('O pedido ficou longo. A transcrição está abaixo para você aproveitar em outra mensagem.')}
     question.value=combined;question.dispatchEvent(new env.Event('input',{bubbles:true}));state('idle','Fala transcrita. Confira o texto e toque em Enviar mensagem.');question.focus();
    }catch(error){if(token===generation)state('idle',error.message)}
   };
   rec.start(1000);state('recording','● Gravando · 0:00 / 1:30. Toque em Concluir ao terminar.');
   timer=env.setInterval(()=>{const elapsed=Math.floor((env.Date.now()-startAt)/1000);if(elapsed>=90){finish();return}status.textContent='● Gravando · '+Math.floor(elapsed/60)+':'+String(elapsed%60).padStart(2,'0')+' / 1:30. Toque em Concluir ao terminar.'},1000);
  }catch(error){if(token!==generation)return;cleanup();const message=({NotAllowedError:'Microfone bloqueado. Permita o acesso nas configurações do navegador ou continue digitando.',NotFoundError:'Não encontrei um microfone conectado.',NotReadableError:'O microfone está ocupado ou indisponível. Feche outro aplicativo e tente novamente.'})[error.name]||error.message;state('idle',message)}
 }
 mic.onclick=start;stop.onclick=finish;cancel.onclick=()=>abort();
 $('voiceDismiss').onclick=()=>{$('voiceTranscript').value='';$('voiceRecovery').hidden=true};
 if(!supported){mic.disabled=true;status.textContent='A gravação não está disponível neste navegador. Você pode digitar o pedido.'}
 let utterance=null,readButton=null;
 function stopReading(){env.speechSynthesis?.cancel();if(readButton){readButton.textContent='Ouvir resposta';readButton.setAttribute('aria-pressed','false')}utterance=null;readButton=null}
 function addReadButton(bubble,text){
  if(!env.speechSynthesis||!env.SpeechSynthesisUtterance)return;
  const button=env.document.createElement('button');button.type='button';button.className='read-answer';button.textContent='Ouvir resposta';button.setAttribute('aria-pressed','false');
  button.onclick=()=>{if(readButton===button){stopReading();return}if(phase!=='idle')return;stopReading();const speech=new env.SpeechSynthesisUtterance(String(text));speech.lang='pt-BR';const voices=env.speechSynthesis.getVoices();speech.voice=voices.find(v=>v.lang==='pt-BR')||voices.find(v=>v.lang.startsWith('pt'))||null;speech.rate=1;utterance=speech;readButton=button;button.textContent='Parar leitura';button.setAttribute('aria-pressed','true');speech.onend=speech.onerror=()=>{if(utterance===speech)stopReading()};env.speechSynthesis.speak(speech)};bubble.append(button);
 }
 const previousStart=mic.onclick;mic.onclick=()=>{stopReading();return previousStart()};
 env.addEventListener('pagehide',()=>{abort('');stopReading()});
 env.document.addEventListener('visibilitychange',()=>{if(env.document.hidden){abort('Gravação interrompida porque você saiu da página.');stopReading()}});
 return {active:()=>phase!=='idle',clear:()=>{abort('');stopReading();status.textContent=supported?'':'A gravação não está disponível neste navegador. Você pode digitar o pedido.';$('voiceTranscript').value='';$('voiceRecovery').hidden=true},cancel:()=>{if(phase!=='idle')abort('');stopReading()},sync:()=>{mic.disabled=!supported||isBusy()},addReadButton,stopReading};
}
