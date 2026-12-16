const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function fileLabel(serial){
 return serial.replace(/^[شحو]-(\d+)$/, 'ملف رقم $1');
}
const kinds = {person:'شخص',event:'قضية',doc:'وثيقة'};
const states = ['مسودة','بانتظار المراجعة','مراجع','معتمد محليا'];
const model = [
 ['الملفات','records(id, slug UNIQUE, serial UNIQUE, kind, title, current_revision_id)','لكل ملف رقم ثابت وإصدارات متعددة. تفاصيل الشخص والقضية والوثيقة في جداول مستقلة مرتبطة برقم الملف.'],
 ['العلاقات والأماكن','relations(id, from_id, to_id, type, start_date, end_date, precision) · places(id, parent_id, name) · event_places(event_id, place_id)','الشخص قد يرتبط بأكثر من قضية. لكل علاقة فترة بدقة يوم أو شهر أو سنة وسند مستقل.'],
 ['الادعاءات وسلسلة الإثبات','claims(id, record_id, relation_id, dimension, statement, grade, reviewed_at, reviewer_id)','الوقوع وهوية المرتكب والصلة ونوع المسؤولية تخضع كل منها لمراجعة مستقلة. أضعف حلقة تحدد العرض ولا يدخل غير المثبت في الإحصائيات.'],
 ['المصادر والأدلة','sources(id, title, url, publisher, origin_group, reliability_notes) · citations(claim_id, source_id, locator, stance) · assets(id, source_id, sha256, rights, archived_at)','كل ادعاء له مصادر مؤيدة أو معارضة مع موضع الاستشهاد. تراجع استقلالية المصادر وحقوق الوسائط.'],
 ['القضاء','proceedings(id, record_id, court, stage, date, source_id)','الإجراء القضائي له مصدر وتاريخ ولا يغير درجة التحقق تلقائيا.'],
 ['التحرير والمراجعة','users(id, role) · revisions(id, record_id, author_id, payload, state, created_at) · reviews(id, revision_id, reviewer_id, decision, note, created_at)','الباحث يحرر والمراجع المستقل يراجع والناشر يعتمد نسخة محددة. أي تعديل ينتج نسخة جديدة وتبقى النسخة المنشورة حتى الاعتماد.'],
 ['التصحيحات والدفاتر','corrections(id, revision_id, reason, response, status) · notebooks(id, title) · entries(notebook_id, record_id, position)','يرتبط التصحيح بالنسخة محل الاعتراض. الدفاتر تجمع الملفات بترتيب تحريري دون نسخها.']
];
const store = 'awzar.desk.v1';
let db, route, current;

// The preview has no server drafts. Compare field values, including repeated checkboxes.
const initialValues = new WeakMap();
function snapshot(dialog) {
 return JSON.stringify([...new FormData(dialog.querySelector('form'))]);
}
function watchEditor(dialog) {
 initialValues.set(dialog, snapshot(dialog));
 dialog.oncancel = event => {
  if (!allowDiscard(dialog)) event.preventDefault();
 };
}
function unsaved(dialog) {
 return dialog.open && initialValues.has(dialog) && snapshot(dialog) !== initialValues.get(dialog);
}
function allowDiscard(dialog) {
 return !unsaved(dialog) || window.confirm('فيه تعديلات لم تُحفظ. هل تريد تجاهلها وإغلاق المحرر؟');
}
function dismissEditor(dialog) {
 if (allowDiscard(dialog)) dialog.close();
}
window.addEventListener('beforeunload', event => {
 if (![modal, $('#panel')].some(unsaved)) return;
 event.preventDefault();
 event.returnValue = true;
});
const search = $('input'), filter = $('.tools select'), modal = $('dialog');
function render(){
 const tab = [...document.querySelectorAll('nav a')].find(a=>a.hash===location.hash)||$('nav a');
 route = tab.hash.slice(1);
 document.querySelectorAll('nav a').forEach(a=>a.removeAttribute('aria-current'));
 tab.setAttribute('aria-current','page');
 revealDesktopSection(tab);
 $('h1').textContent=tab.textContent;
 $('#other').innerHTML='';
 if(studio()||workspace()) return;
 $('#list').hidden=$('#add').hidden=['model','history'].includes(route);
 $('#add').hidden ||= !allowed(0);
 if(route==='model'){
  $('#other').innerHTML='<p>تصور مبدئي للعلاقات قبل تنفيذ قاعدة البيانات</p>'+model.map(([title,fields,n],i)=>'<details '+(i===0?'open':'')+'><summary>'+title+'</summary><code>'+fields+'</code>'+n+'</details>').join('');
  return;
 }
 if(route==='history'){
  $('#other').innerHTML=db.log.map(l=>'<p>'+esc(l)+'</p>').join('')||'لا توجد تعديلات محلية حتى الآن. سيظهر هنا وقت الحفظ واسم الملف وحالة التحرير.';
  return;
 }
 const count=k=>db.rows.filter(r=>k==='review'?r.state===1:r.kind===k).length;
 $('#stats').innerHTML=['person','event','doc','review'].map((k,i)=>'<a href="#'+k+'">'+['الأشخاص','القضايا','الوثائق','للمراجعة'][i]+'<strong>'+count(k)+'</strong></a>').join('');
 filter.hidden=route==='review';
 const query=archiveQuery(search.value, db.rows.map(r=>fold(r.serial)));
 const rows=db.rows.filter(r=>(route==='all'||route===r.kind||route==='review'&&r.state===1)&&(!filter.value||states[r.state]===filter.value)&&query.matches(fold(r.serial),fold(r.title+' '+r.serial)));
 $('output').textContent=rows.length+' ملف';
 $('#rows').innerHTML=rows.length?'<div class="row labels"><span>الملف ورقمه</span><span>النوع</span><span>حالة التحرير</span></div>'+rows.map(r=>'<button class="row" data-key="'+esc(r.key)+'"><span class="name">'+(r.image?'<img loading="lazy" alt="" src="'+esc(r.image)+'">':'')+'<b>'+esc(r.title)+'<small>'+esc(fileLabel(r.serial))+'<span class="mobile-kind"> · '+kinds[r.kind]+'</span></small></b></span><span class="kind">'+kinds[r.kind]+'</span><span class="state '+(r.state===1?'accent':'')+'">'+states[r.state]+(route==='review'?'<small class="review-reason">'+(r.claim&&r.source?'بانتظار فحص الادعاء والسند':'يلزم استكمال الادعاء أو السند')+'</small>':'')+'</span><i>←</i></button>').join(''):'<p>لا توجد ملفات مطابقة</p>';
}
function edit(row){
 current=row;
 const r=row||{kind:kinds[route]?route:'person'};
 $('#caption').textContent=row?'تحرير الملف · '+r.serial:'ملف جديد';
 const opts=(pairs,val)=>pairs.map(([k,v])=>'<option value="'+esc(k)+'" '+(val===k?'selected':'')+'>'+esc(v)+'</option>').join('');
 $('#fields').innerHTML='<label>نوع الملف<select name="kind" '+(row?'disabled':'')+'>'+opts(Object.entries(kinds),r.kind)+'</select></label><label>اسم الملف<input required maxlength="140" pattern=".*\\S.*" name="title" value="'+esc(r.title)+'"></label><label>القضية المرتبطة<select name="related"><option value="">بدون ارتباط</option>'+opts(db.rows.filter(x=>x.kind==='event'&&x!==r).map(x=>[x.key,x.title]),r.related)+'</select></label><details><summary>إضافة ادعاء وسند للمراجعة</summary><label>حلقة الإثبات<select name="dimension"><option value="">حدد الحلقة</option>'+opts(['الوقوع','هوية المرتكب','الصلة','نوع المسؤولية'].map(k=>[k,k]),r.dimension)+'</select></label><label>نص الادعاء<textarea name="claim">'+esc(r.claim)+'</textarea></label><label>المصدر وموضع الاستشهاد<input name="source" value="'+esc(r.source)+'"></label></details><label>ملاحظة التحرير<textarea name="note">'+esc(r.note)+'</textarea></label><div role="alert" class="accent"></div>';
 $('footer').innerHTML='<button value="draft" class="light">حفظ مسودة</button>'+(r.state===1?'<button value="accept">تسجيل المراجعة</button>':'<button value="review">إحالة للمراجعة</button>');
 specialize(r);
 if(!allowed(0)){
  $('#fields').querySelectorAll('input,textarea,select').forEach(el=>el.disabled=true);
  $('footer').innerHTML=row?.state===1&&allowed(1)?'<button value="accept">تسجيل المراجعة</button>':'عرض فقط';
 }
 if(!allowed(1)) $('button[value=accept]')?.remove();
 if(r.state===2&&$('#role').selectedIndex===0&&r.claim&&r.source){
  $('footer [value=review]').outerHTML='<button value="approve">اعتماد محلي</button>';
 }
 modal.showModal();
 watchEditor(modal);
 $('#fields').scrollTop=0;
}
$('form').onsubmit=e=>{
 e.preventDefault();
 const data=allowed(0)?Object.fromEntries(new FormData(e.target)):{...current};
 const state={draft:0,review:1,accept:2,approve:3}[e.submitter.value];
 const error=$('[role=alert]');
 if(state && data.claim?.trim() && !data.dimension && allowed(0)){
  $('#fields details').open=true;
  error.textContent='حدد حلقة الإثبات لهذا الادعاء';
  $('#fields [name=dimension]').focus();
  return;
 }
 if(state&&(!data.claim?.trim()||!data.source?.trim())){
  $('#fields details').open=true;
  error.textContent='أكمل الادعاء ومصدره قبل المراجعة';
  const field=$(!data.claim?.trim()?'#fields [name=claim]':'#fields [name=source]');
  if(field.disabled)error.scrollIntoView({block:'nearest'});
  else field.focus();
  return;
 }
 if(state>=2&&Object.keys(data).filter(k=>k!=='note').some(k=>(data[k]||'')!==(k==='photo'?(current.photo??current.image??''):(current[k]||'')))){
  error.textContent='تغير المحتوى. احفظ مسودة ثم أعد الإحالة';error.scrollIntoView({block:'nearest'});return;
 }
 const row={...(current||{key:crypto.randomUUID(),serial:'محلي-'+(db.rows.length+1)}),...data,state};
 if(data.photo!==undefined)row.image=data.photo;
 const next={...db,versions:revision(row,current),rows:[row,...db.rows.filter(x=>x!==current)],log:[new Date().toLocaleString('ar-EG')+' · '+row.title+' · '+states[state],...db.log]};
 try{localStorage.setItem(store,JSON.stringify(next))}catch{error.textContent='تعذر الحفظ في المتصفح';return}
 db=next;modal.close();reset();$('h1').tabIndex=-1;$('h1').focus();
};
function reset(){search.value=filter.value='';render()}
async function init(){
 db=JSON.parse(localStorage.getItem(store))||{rows:await (await fetch('sample.json')).json(),log:[]};
 setupDesk();
 const seed=await (await fetch("seed.json")).json();
 db.groups??=seed.groups;db.versions??=[];
 db.rows=db.rows.map(r=>({...seed.records[r.key],...r}));
 $('#add').onclick=()=>edit();
 $('#close').onclick=()=>dismissEditor(modal);
 $('#rows').onclick=e=>{const b=e.target.closest('button');if(b)edit(db.rows.find(r=>r.key===b.dataset.key))};
 search.oninput=filter.onchange=render;
 window.onhashchange=event=>{
  if (![modal, $('#panel')].every(allowDiscard)) {
   history.replaceState(null, '', event.oldURL);
   return;
  }
  modal.close();
  $('#panel').close();
  toggleNav(false);
  reset();
  window.scrollTo(0,0);
  $('h1').focus({preventScroll:true});
 };
 reset();
}
init().catch(()=>$('#other').textContent='تعذر فتح بيانات المعاينة. تحقق من التخزين المحلي وأعد التحميل.');
