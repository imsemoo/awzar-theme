const steps=['وقوع الحدث','هوية المرتكب','صلة الشخص بالحدث','نوع المسؤولية'];
const grades=['قيد التحقق','مرجح','مختلف عليه','رواية تاريخية','مفند','مثبت'];
const checks=['أصالة الدليل','استقلال المصادر','منهجية الجمع','التحقق المستقل','فحص التعارضات'];
const rights=['تحرير الملفات','مراجعة الملفات','تحرير المصادر','تقديم تصحيح','البت في التصحيحات','تحرير الإثبات','مراجعة الإثبات'];
let person, eventKey;
function setupDesk(){
 db.permissions??=[[0,1,2,3,4,5,6],[0,2,3,5],[1,3,4,6],[]];
 db.sources??=db.rows.filter(x=>x.kind==='doc').map(x=>({key:x.key,title:x.title,type:'وثيقة أرشيفية',origin:x.serial}));
 db.fixes??=[];db.proofs??={};
 person=db.rows.find(x=>x.kind==='person').key;
 eventKey=db.rows.find(x=>x.key===person).related;
 $('#role').onchange=render;
}
function allowed(i){return db.permissions[$('#role').selectedIndex].includes(i)}
function save(changes,note){
 const next={...db,...changes,log:[new Date().toLocaleString('ar-EG')+' · '+$('#role').value+' · '+note,...db.log]};
 try{localStorage.setItem(store,JSON.stringify(next))}catch{alert('تعذر حفظ التغييرات محليا');return}
 db=next;$('#panel').close();render();
}
function options(items,value){
 return items.map(x=>{const k=x.key??x;return '<option value="'+esc(k)+'" '+(k===value?'selected':'')+'>'+esc(x.title??x)+'</option>'}).join('');
}
function input(label,name,value='',required=true){
 return '<label>'+label+'<input name="'+name+'" '+(required?'required pattern=".*\\S.*"':'')+' value="'+esc(value)+'"></label>';
}
function pick(label,name,items,value){
 return '<label>'+label+'<select name="'+name+'">'+options(items,value)+'</select></label>';
}
function popup(title,body,action,submit){
 const form=$('#work');
 form.innerHTML='<div class="heading"><h2 id="panelTitle">'+title+'</h2><button type="button" class="light" aria-label="إغلاق">×</button></div><div class="work-body"><fieldset '+(action?'':'disabled')+'>'+body+'</fieldset></div><p role="alert" class="accent"></p>'+(action?'<button>'+action+'</button>':'عرض فقط');
 form.querySelector('button').onclick=()=>dismissEditor($('#panel'));
 form.onsubmit=e=>{e.preventDefault();if(action)submit(Object.fromEntries(new FormData(form)))};
 $('#panel').showModal();
 watchEditor($('#panel'));
}
function workspace(){
 if(!['sources','fixes','roles','proof'].includes(route))return false;
 $('#list').hidden=$('#add').hidden=true;
 const box=$('#other');
 if(route==='roles'){
  box.innerHTML='<p>بدّل الدور من أعلى الصفحة لتجربة الصلاحيات محليا. المدير ثابت.</p><form id="matrix">'+[...$('#role').options].map((o,i)=>'<fieldset><legend>'+o.value+'</legend>'+rights.map((r,j)=>'<label><input type="checkbox" name="r'+i+'" value="'+j+'" '+(db.permissions[i].includes(j)?'checked ':'')+(i===0||$('#role').selectedIndex?'disabled':'')+'>'+r+'</label>').join('')+'</fieldset>').join('')+($('#role').selectedIndex?'':'<button>حفظ الصلاحيات</button>')+'</form>';
  $('#matrix').onsubmit=e=>{
   e.preventDefault();const f=new FormData(e.target);
   const changes=[...e.target.querySelectorAll('input')].filter(el=>el.checked!==el.defaultChecked);
   if(!changes.length) return;
   const summary=changes.map(el=>el.closest('fieldset').querySelector('legend').textContent+' · '+el.parentElement.textContent+(el.checked?' (منح)':' (إلغاء)')).join('\n');
   if(!window.confirm('حفظ تعديلات الصلاحيات المحلية؟\n'+summary)) return;
   save({permissions:db.permissions.map((a,i)=>i?f.getAll('r'+i).map(Number):a)},'تحديث الصلاحيات');
  };
 }else if(route==='proof') proofList(box);
 else{
  const sources=route==='sources',items=db[route];
  const open=sources?sourceEditor:correction;
  box.innerHTML='<div class="heading"><p>'+items.length+(sources?' مصدر في المكتبة':' طلب تصحيح')+'</p>'+(allowed(sources?2:3)?'<button id="create">'+(sources?'＋ مصدر جديد':'＋ طلب تصحيح')+'</button>':'')+'</div>'+items.map((x,i)=>'<button class="entry" data-i="'+i+'"><b>'+esc(x.title)+'</b><span>'+esc(sources?x.type+' · '+x.origin+' · مواضع الاستشهاد '+Object.values(db.proofs).filter(p=>p.support===x.key||p.counter===x.key).length:x.status)+'</span>←</button>').join('')+(!items.length?'<details open><summary>لا توجد طلبات</summary>يرتبط كل طلب بملف محدد ويظل قرار المراجعة منفصلا عن المحتوى العام.</details>':'');
  box.querySelectorAll('.entry').forEach(b=>b.onclick=()=>open(items[b.dataset.i]));
  if($('#create'))$('#create').onclick=()=>open();
 }
 return true;
}
function sourceEditor(x={}){
 popup('بطاقة المصدر',input('العنوان','title',x.title)+pick('النوع','type',['وثيقة أرشيفية','تقرير','شهادة','حكم قضائي','دراسة','مادة إعلامية'],x.type)+input('الجهة أو أصل النقل','origin',x.origin)+input('الرابط أو رقم الحفظ','reference',x.reference||x.origin)+input('ملاحظات الموثوقية','notes',x.notes,false),allowed(2)?'حفظ المصدر':'',d=>{
  if(x.key&&Object.keys(d).every(k=>d[k]===(x[k]||''))){$('#panel').close();return}
  if(db.sources.some(s=>s!==x&&s.title.trim()===d.title.trim()))return $('#work [role=alert]').textContent='المصدر موجود بالفعل';
  const key=x.key||crypto.randomUUID();
  const proofs={...db.proofs};
  for(const [id,p] of Object.entries(proofs)){
   if([p.support,p.counter].includes(key))proofs[id]={...p,grade:grades[0],checked:[],pending:false};
  }
  save({proofs,sources:[{...d,key},...db.sources.filter(s=>s!==x)]},'حفظ المصدر وإعادة فتح الحلقات المرتبطة · '+d.title);
 });
}
function correction(x){
 if(!x)return popup('طلب تصحيح',pick('الملف','record',db.rows)+input('موضع الخطأ','location')+input('النص المقترح','change')+input('السند','reason'),'إرسال للمراجعة',d=>{
  const title=db.rows.find(r=>r.key===d.record).title;
  save({fixes:[{...d,title,status:'مفتوح'},...db.fixes]},'طلب تصحيح · '+title);
 });
 popup('مراجعة التصحيح','<b>'+esc(x.title)+'</b><p>الموضع · '+esc(x.location)+'</p><p>المقترح · '+esc(x.change)+'</p><p>السند · '+esc(x.reason)+'</p>'+pick('القرار','status',['مفتوح','قيد المراجعة','مقبول للتحرير','مرفوض'],x.status)+input('سبب القرار','reply',x.reply),allowed(4)?'تسجيل القرار':'',d=>save({fixes:db.fixes.map(a=>a===x?{...a,...d}:a)},x.title+' · '+d.status+' · '+d.reply));
}
function proofList(box){
 const events=db.rows.filter(x=>x.kind==='event');
 if(!eventKey)eventKey=events[0].key;
 const keys=steps.map((_,i)=>[person,eventKey,i].join(':'));
 const links=keys.map(k=>db.proofs[k]||{});
 const count=links.filter(p=>p.grade==='مثبت').length;
 box.innerHTML='<div class="pair">'+pick('الشخص','person',db.rows.filter(x=>x.kind==='person'),person)+pick('القضية','event',events,eventKey)+'</div><div class="summary"><strong>'+count+' / 4</strong> حلقات مثبتة · '+(count===4?'اكتملت المراجعة التجريبية':'لا تدخل السلسلة في الإحصائيات')+'</div>'+links.map((p,i)=>'<button class="entry"><b><em>0'+(i+1)+'</em>'+steps[i]+'</b><span>'+esc(p.pending?'بانتظار المراجعة':p.grade||'لم تفحص')+'</span>←</button>').join('')+'<p>كل حلقة تحتاج سندا مستقلا. اختيار شخص وقضية لا يثبت صلة بينهما.</p>';
 box.querySelector('[name=person]').onchange=e=>{person=e.target.value;eventKey=db.rows.find(x=>x.key===person).related;render()};
 box.querySelector('[name=event]').onchange=e=>{eventKey=e.target.value;render()};
 box.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>linkEditor(keys[i],links[i],i));
}
function linkEditor(key,p,i){
 const review=p.pending&&allowed(6)&&p.author!==$('#role').value;
 const edit=allowed(5)&&!review;
 const sources=[{key:'',title:'اختر المصدر'},...db.sources];
 const evidence=input('نص الادعاء','claim',p.claim)+pick('مصدر مؤيد','support',sources,p.support)+input('موضع الاستشهاد','locator',p.locator)+pick('مصدر معارض إن وجد','counter',sources,p.counter)+input('تفسير التعارض','conflict',p.conflict,false);
 const decision=pick('درجة التحقق','grade',review||!edit?grades:grades.slice(0,5),p.grade)+checks.map((c,j)=>'<label class="check"><input type="checkbox" name="check" value="'+j+'" '+(!review&&p.checked?.includes(String(j))?'checked':'')+'>'+c+'</label>').join('')+input('التعليل','note',p.note);
 popup(steps[i],'<fieldset '+(edit?'':'disabled')+'>'+evidence+'</fieldset>'+(review?'<p>محرر السند · '+esc(p.author)+'</p>':'')+(!edit&&!review?'<p>'+esc(p.grade||'لم تفحص')+' · المراجعة تتطلب دورا مستقلا</p>':'')+decision,review?'تسجيل التقييم':edit?'إحالة لمراجع مستقل':'',d=>{
  const entry={...p,...d,checked:new FormData($('#work')).getAll('check'),pending:!review};
  const fail=s=>$('#work [role=alert]').textContent=s;
  if(!entry.support)return fail('اختر مصدرا مؤيدا');
  if(entry.counter&&(!entry.conflict.trim()||entry.counter===entry.support))return fail('اختر مصدرا معارضا مختلفا وفسر التعارض');
  if(d.grade==='مثبت'&&entry.checked.length!==5)return fail('راجع المعايير الخمسة قبل الإثبات');
  if(review)entry.reviewer=$('#role').value;
  else entry.author=$('#role').value;
  save({proofs:{...db.proofs,[key]:entry}},steps[i]+' · '+(review?d.grade:'إحالة للمراجعة'));
 });
}
