const profiles={
 person:{orig:'الاسم الأصلي',role:'المنصب',inst:'الجهة',period:'الفترة',bio:'السيرة',timeline:'التسلسل الزمني',relations:'العلاقات'},
 event:{place:'المكان',facet:'الإقليم',year:'السنة',period:'الفترة',count:'الحصيلة ومصدرها',timeline:'تسلسل الوقائع',responsibility:'المسؤوليات محل البحث'},
 doc:{holder:'جهة الحفظ',facet:'اللغة',year:'السنة',what:'الوصف',original:'رابط الأصل أو رقم الحفظ',transcript:'التفريغ',translation:'الترجمة',rights:'حقوق الاستخدام'}
};
const labels={title:'العنوان',note:'ملاحظة',claim:'الادعاء',source:'السند',dimension:'الحلقة',related:'القضية',photo:'الصورة',...profiles.person,...profiles.event,...profiles.doc};
const groups={
 org:{category:'نوع الجهة',place:'المقر',period:'الفترة',summary:'نبذة',record:'ملف مرتبط'},
 voices:{privacy:'الهوية',record:'الملف',summary:'نص الشهادة',source:'سند الشهادة',consent:'إذن الاستخدام'},
 victims:{privacy:'الهوية',record:'القضية',summary:'بيانات الواقعة',source:'المصدر'},
 media:{url:'رابط الوسيط',alt:'وصف بديل',rights:'الحقوق والترخيص',record:'الملف'},
 books:{summary:'مقدمة الدفتر',entries:'الملفات بالترتيب'},
 home:{summary:'مقدمة الأرشيف',record:'الملف البارز',entries:'ترتيب الملفات المختارة'},
 users:{role:'الدور',status:'حالة الحساب'},
 settings:{summary:'وصف الموقع',contact:'عنوان التواصل',notice:'تنويه الموقع'}
};
function fields(schema,x){
 return Object.entries(schema).map(([k,l])=>{
  let choices={role:['باحث','مراجع','مدير','قارئ'],status:['نشط','موقوف'],privacy:['اسم مستعار','محجوب','معلن بإذن'],consent:['غير متاح للنشر','موافقة موثقة'],record:[{key:'',title:'اختر ملفا'},...db.rows.filter(r=>route!=='victims'||r.kind==='event')]};
  if(k==='entries')return '<details><summary>'+l+'</summary><output class="rank-preview" aria-live="polite"></output>'+db.rows.map(r=>'<label class="rank"><input type="number" min="1" max="999" name="rank-'+r.key+'" value="'+esc(x['rank-'+r.key])+'">'+esc(r.title)+'</label>').join('')+'</details>';
  if(choices[k]&&groups[route])return pick(l,k,choices[k],x[k]);
  if(['bio','timeline','relations','responsibility','what','transcript','translation','summary'].includes(k))return '<label class="wide">'+l+'<textarea rows="3" name="'+k+'">'+esc(x[k])+'</textarea></label>';
  return input(l,k,x[k],false);
 }).join('');
}
function specialize(r){
 const select=$('#fields [name=kind]');
 select.closest('label').nextElementSibling.insertAdjacentHTML('afterend','<div id="profile"></div>');
 const drafts={};
 let kind;
 function draw(){
  if(kind)drafts[kind]=Object.fromEntries([...$('#profile').querySelectorAll('input,select,textarea')].map(el=>[el.name,el.value]));
  kind=select.value;
  const v=drafts[kind]||r;
  $('#profile').innerHTML='<h3>بيانات '+kinds[kind]+'</h3><div class="pair">'+fields(profiles[kind],v)+pick('صورة من المكتبة','photo',[{key:'',title:'بدون صورة'},...db.groups.media.map(m=>({key:m.url,title:m.title}))],v.photo??r.image)+'</div>';
 }
 select.onchange=draw;draw();
 $('footer').insertAdjacentHTML('afterbegin','<button class="light" type="button" id="preview">معاينة</button>');
 $('#preview').onclick=()=>{
  const values={...r,...Object.fromEntries(new FormData(modal.querySelector('form')))};
  const image=values.photo??values.image;
  popup('معاينة تحريرية','<article class="paper"><small>معاينة المسودة · بدون نشر</small>'+(image?.startsWith('https://')?'<img src="'+esc(image)+'" alt="">':'')+'<small>'+kinds[values.kind]+'</small><h2>'+esc(values.title)+'</h2>'+Object.keys(profiles[values.kind]).concat('related','claim','source').map(k=>values[k]?'<p><b>'+esc(profiles[values.kind][k]||labels[k])+'</b><br>'+display(k,values[k])+'</p>':'').join('')+'</article>','');
 };
}
function display(k,v){return esc((k==='related'?db.rows.find(x=>x.key===v)?.title:v)||'—')}
function revisionValue(row,key){
 return key==='photo' ? row.photo ?? row.image ?? '' : row[key] ?? '';
}
function describeChange(row,key){
 const value=revisionValue(row,key);
 if(key!=='photo')return display(key,value);
 if(!value)return 'بدون صورة';
 const media=db.groups.media.find(item=>item.url===value);
 return esc(media?.title||'صورة الملف')+'<small dir="ltr">'+esc(value.split('?')[0].split('/').pop().slice(-45))+'</small>';
}
function revision(row,old){
 const items=[{row,date:new Date().toLocaleString('ar-EG'),role:$('#role').value}];
 if(old&&!db.versions.some(v=>v.row.key===old.key))items.push({row:old,date:'قبل أول تعديل',role:'النسخة الأصلية'});
 return [...items,...db.versions];
}
function versions(box){
 box.innerHTML='<p>قارن الإصدار بالملف الحالي. الاستعادة تنشئ مسودة جديدة.</p>'+ (db.versions.map((v,i)=>'<button class="entry" data-index="'+i+'"><b>'+esc(v.row.title)+'</b><span>'+esc(v.date)+' · '+esc(v.role)+'</span>←</button>').join('')||'تظهر المقارنة بعد حفظ تغيير على ملف موجود. الاستعادة تحفظ نسخة جديدة للمراجعة.');
 box.querySelectorAll('button').forEach(b=>b.onclick=()=>{
  const v=db.versions[b.dataset.index].row,now=db.rows.find(r=>r.key===v.key);
  const diff=Object.keys(labels).filter(k=>revisionValue(v,k)!==revisionValue(now,k)).map(k=>'<p><b>'+labels[k]+'</b><br>الحالي · '+describeChange(now,k)+'<br>المحفوظ · '+describeChange(v,k)+'</p>').join('');
  popup('مقارنة الإصدارات',diff||'لا فروق في حقول المحتوى',diff&&allowed(0)?'استعادة كمسودة':'',()=>{
   const row={...v,state:0};
   save({rows:db.rows.map(r=>r===now?row:r),versions:revision(row,now)},'استعادة · '+v.title);
  });
 });
}
function overview(box){
 const review=db.rows.filter(r=>r.state===1);
 const stats=[['all','ملف',db.rows.length],['review','للمراجعة',review.length],['fixes','طلبات مفتوحة',db.fixes.filter(x=>['مفتوح','قيد المراجعة'].includes(x.status)).length],['sources','مصدر',db.sources.length]];
 box.innerHTML='<div class="banner"><small>مكتب التحرير &nbsp; / &nbsp; أوزار</small><h2>أعمال تنتظر المراجعة</h2><a href="#review">فتح قائمة المراجعة ←</a></div><div id="stats">'+stats.map(([url,n,c])=>'<a href="#'+url+'">'+n+'<strong>'+c+'</strong></a>').join('')+'</div><div class="columns"><section><h2>ملفات بانتظار القرار</h2>'+ (review.slice(0,5).map(r=>'<button class="task"><img alt="" src="'+esc(r.image||'logo.svg')+'"><span>'+esc(r.title)+'<small>'+esc(fileLabel(r.serial))+'</small></span>←</button>').join('')||'لا توجد ملفات معلقة')+'</section><section><h2>تنبيهات التحرير</h2><a href="#proof">'+Object.values(db.proofs).filter(p=>p.pending).length+' حلقات بانتظار التحقق ←</a><a href="#media">'+db.groups.media.filter(m=>!m.rights?.trim()).length+' وسائط تحتاج توثيق الحقوق ←</a><h2>آخر التغييرات</h2>'+ (db.log.slice(0,3).map(l=>'<p>'+esc(l)+'</p>').join('')||'لا توجد تعديلات محلية')+'</section></div>';
 box.querySelectorAll('.task').forEach((b,i)=>b.onclick=()=>edit(review[i]));
}
function studio(){
 if(!groups[route]&&!['dashboard','versions'].includes(route))return false;
 $('#list').hidden=$('#add').hidden=true;
 const box=$('#other');
 if(route==='dashboard')overview(box);
 else if(route==='versions')versions(box);
 else{
  const items=db.groups[route], can=['settings','users'].includes(route)?!$('#role').selectedIndex:allowed(0);
  function open(x={}){
   const title=['voices','victims'].includes(route)?'معرّف العرض دون بيانات حساسة':'الاسم أو العنوان';
   popup($('h1').textContent,input(title,'title',x.title)+fields(groups[route],x),can?'حفظ محلي':'',d=>{
    const ranks=Object.keys(d).filter(k=>k.startsWith('rank-')&&d[k]).map(k=>Number(d[k]));
    const fail=s=>$('#work [role=alert]').textContent=s;
    if(new Set(ranks).size!==ranks.length)return fail('استخدم رقما مختلفا لكل ملف');
    if(route==='media'&&!/^https:\/\//.test(d.url))return fail('أدخل رابط HTTPS للوسيط');
    if(['voices','victims'].includes(route)&&(!d.record||!d.source.trim()))return fail('حدد الملف والمصدر');
    const item={...x,...d};
    save({groups:{...db.groups,[route]:items.includes(x)?items.map(y=>y===x?item:y):[item,...items]}},$('h1').textContent+' · '+d.title);
   });
   const preview=$('.rank-preview');
   if(preview){
    function showOrder(){
     const chosen=[...$('#work').querySelectorAll('.rank input')].filter(el=>el.value)
      .sort((a,b)=>a.valueAsNumber-b.valueAsNumber);
     preview.textContent=chosen.length?'ترتيب العرض · '+chosen.map(el=>el.parentElement.textContent).join(' ← '):'اكتب رقمًا أمام كل ملف تريد عرضه لمعاينة الترتيب.';
    }
    preview.closest('details').addEventListener('input',showOrder);
    showOrder();
   }
  }
  box.innerHTML='<div class="heading"><p>'+items.length+' سجل محلي</p>'+(can&&!['settings','home'].includes(route)?'<button id="create">＋ إضافة</button>':'')+'</div>'+(['voices','victims','users'].includes(route)?'<p>محاكاة فقط. استخدم بيانات افتراضية دون أسماء حقيقية أو معلومات اتصال.</p>':'')+'<div class="'+(route==='media'?'gallery':'')+'">'+(items.map(x=>'<button class="entry">'+(route==='media'?'<img loading="lazy" src="'+esc(x.url)+'" alt="">':'')+'<b>'+esc(x.title)+'</b><span>'+esc(route==='media'?(x.rights||'الحقوق غير مسجلة')+' · '+(x.alt?'وصف مسجّل':'ينقص الوصف البديل'):x.role||x.privacy||x.category||x.status||(can?'تحرير':'عرض'))+'</span>←</button>').join('')||({voices:'لا شهادات بعد. ابدأ بمعرّف مستعار وحدّد السند وإذن الاستخدام قبل المراجعة.',victims:'لا سجلات بعد. استخدم معرّف عرض آمنًا واربطه بالقضية دون بيانات حساسة.'}[route]||'لا توجد سجلات بعد. استخدم إضافة لإنشاء أول سجل.'))+'</div>';
  if($('#create'))$('#create').onclick=()=>open();
  box.querySelectorAll('.entry').forEach((b,i)=>b.onclick=()=>open(items[i]));
 }
 return true;
}

const menuButton = document.querySelector('#sections');
const navigation = document.querySelector('#navigation');
const compactDesk = matchMedia('(max-width: 950px)');

function toggleNav(open) {
  menuButton.setAttribute('aria-expanded', String(open));
  if (open) navigation.scrollTop = 0;
}

function revealDesktopSection(tab) {
  if (compactDesk.matches) return;
  // Keep the current section visible without scrolling the editor or its results.
  const sidebar = navigation.closest('aside');
  const link = tab.getBoundingClientRect();
  const box = sidebar.getBoundingClientRect();
  if (link.top < box.top) sidebar.scrollTop += link.top - box.top;
  if (link.bottom > box.bottom) sidebar.scrollTop += link.bottom - box.bottom;
}

menuButton.addEventListener('click', () => toggleNav(menuButton.getAttribute('aria-expanded') !== 'true'));
navigation.addEventListener('click', e => {
  const link = e.target.closest('a');
  if (!link || !compactDesk.matches) return;
  toggleNav(false);
  if (link.hash === location.hash) {
    window.scrollTo(0, 0);
    document.querySelector('h1').focus({preventScroll: true});
  }
});
function dismissNav(e) {
  if (menuButton.getAttribute('aria-expanded') === 'true' &&
      !menuButton.contains(e.target) && !navigation.contains(e.target)) toggleNav(false);
}
document.addEventListener('pointerdown', dismissNav);
document.addEventListener('focusin', dismissNav);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
    toggleNav(false);
    menuButton.focus();
  }
});
compactDesk.addEventListener('change', () => {
  toggleNav(false);
  const active = navigation.querySelector('[aria-current]');
  if (active) revealDesktopSection(active);
});
