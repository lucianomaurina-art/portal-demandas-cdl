/* Shared form bridge. It never submits a form or writes to the database. */
window.CDLAssistantForms={
 snapshot(form,mapping){
  if(!form)return{fields:{},options:{},required:[],missing:[],token:null};
  const fields={},options={},required=[],missing=[],controls={};
  for(const [key,selector]of Object.entries(mapping)){
   const el=form.querySelector(selector);if(!el)continue;fields[key]=el.value||'';
   if(el.tagName==='SELECT')options[key]=[...el.options].filter(o=>o.value&&!o.disabled).map(o=>({value:o.value,label:o.textContent}));
   if(el.required)required.push(key);
   const label=el.getAttribute('aria-label')||el.closest('label')?.childNodes[0]?.textContent?.trim()||key;
   controls[key]={label,type:el.tagName==='TEXTAREA'?'textarea':el.tagName==='SELECT'?'select':el.type||'text',required:el.required,disabled:el.disabled,readOnly:el.readOnly,invalid:el.willValidate&&!el.validity.valid,min:el.min||'',max:el.max||'',step:el.step||'',maxLength:el.maxLength>0?el.maxLength:null,placeholder:el.getAttribute('placeholder')||''};
  }
  for(const el of form.querySelectorAll('input,select,textarea')){
   if(el.disabled||el.readOnly||el.type==='hidden'||!el.willValidate||el.validity.valid)continue;
   const label=el.getAttribute('aria-label')||el.closest('label')?.childNodes[0]?.textContent?.trim()||el.name||'Campo obrigatório';
   const fieldKey=Object.keys(mapping).find(k=>form.querySelector(mapping[k])===el)||null;
   missing.push({name:fieldKey||el.name,fieldKey,label,message:el.validationMessage});
  }
  return{fields,options,required,missing,controls,token:form.dataset.assistantToken||null};
 },
 apply(form,mapping,patch){
  const changed=[],rejected=[];
  for(const [key,selector]of Object.entries(mapping)){
   if(!Object.hasOwn(patch,key))continue;const el=form.querySelector(selector),value=String(patch[key]??'');
   if(!el||el.disabled||el.readOnly){rejected.push(key);continue}
   if(el.tagName==='SELECT'&&![...el.options].some(x=>x.value===value&&!x.disabled)){rejected.push(key);continue}
   if(el.maxLength>0&&value.length>el.maxLength){rejected.push(key);continue}
   const old=el.value;el.value=value;
   if(el.validity.badInput||el.validity.typeMismatch||el.validity.rangeUnderflow||el.validity.rangeOverflow||el.validity.stepMismatch||(value&&el.value==='')){el.value=old;rejected.push(key);continue}
   if(old!==el.value){changed.push(key);el.classList.add('cdl-ai-updated');el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}
  }
  return{changed,rejected};
 },
 focusReview(form){
  const invalid=[...form.elements].find(el=>el.willValidate&&!el.validity.valid);
  if(invalid){invalid.focus();invalid.reportValidity();return false}
  form.querySelector('[type=submit],button:not([type])')?.focus();form.scrollIntoView({behavior:'smooth',block:'start'});return true;
 }
};
if(!document.getElementById('cdl-assistant-field-style')){
 const style=document.createElement('style');style.id='cdl-assistant-field-style';style.textContent='.cdl-ai-updated{outline:2px solid #42a884!important;outline-offset:1px;background-color:#f0faf5!important}';document.head.append(style);
 for(const type of ['input','change'])document.addEventListener(type,event=>{
  if(!event.target.closest?.('form[data-assistant-token]'))return;
  if(event.isTrusted)event.target.classList.remove('cdl-ai-updated');
  window.dispatchEvent(new CustomEvent('cdl-assistant-form-change'));
  if(window!==parent)parent.dispatchEvent(new CustomEvent('cdl-assistant-form-change'));
 });
}
