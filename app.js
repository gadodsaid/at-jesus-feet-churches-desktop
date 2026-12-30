const KEY='at-jesus-feet-churches-v1';
const CTX_KEY='at-jesus-feet-churches-ctx';
const FOUNDER_KEY='at-jesus-feet-churches-founder';
const SESSION_KEY='at-jesus-feet-churches-session'; // جلسة الراعي/العضو محفوظة على الجهاز بقرار المستخدم 2026-12-30
const THEME_KEY='at-jesus-feet-churches-theme';
const FOUNDER_NAME='صموئيل سمعان';
const FOUNDER_PHONE='+963938092717';
const APP_VERSION=1; // بصمة الإصدار الظاهرة «الإصدار ١» بقرار المستخدم في 2026-12-30 مع الحفاظ على آخر تحديث كاملًا
const APP_MARK='نحو خدمة أفضل · فكرة Samuel Samaan';
function versionStamp(){return 'الإصدار '+String(APP_VERSION).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d])+' · '+APP_MARK}
function versionFooterHTML(){return `<footer class="versionFooter">${versionStamp()}<br>طلب التطبيق يتم من الأخ صموئيل سمعان</footer>`}

/* ---------- تحديث التطبيق إلى أحدث إصدار ---------- */
const APP_BUILD=22; // رقم البناء الداخلي: يجب أن يطابق ?v= في index.html ونسخة عامل الخدمة، ويُرفع مع كل نشر. بصمة الإصدار الظاهرة «الإصدار ١»
const APP_UPDATE_PENDING_KEY='at-jesus-feet-churches-pending-update';
let appUpdateState={phase:'idle',message:'اضغط الزر للتحقق من وجود تحديث جديد.',remoteBuild:null,remoteStamp:'',checkedAt:null,justUpdated:false};
let appUpdatePromise=null;
let appUpdateRegistration=null;
let appUpdateReloading=false;
function appUpdateButtonLabel(){
 if(appUpdateState.phase==='checking')return 'جارٍ التحقق…';
 if(appUpdateState.phase==='updating')return 'جارٍ التحديث…';
 if(appUpdateState.phase==='available')return 'تحديث النسخة الآن';
 if(appUpdateState.phase==='error')return 'إعادة محاولة التحديث';
 return 'التحقق من التحديث';
}
function appUpdatePanelHTML(){
 const busy=appUpdateState.phase==='checking'||appUpdateState.phase==='updating';
 const checked=appUpdateState.checkedAt?`<span class="appUpdateChecked">آخر فحص: ${esc(appUpdateState.checkedAt)}</span>`:'';
 return `<section class="appUpdatePanel" aria-label="تحديث التطبيق">
  <div class="appUpdateText"><b>تحديث التطبيق</b>
  <span>النسخة الحالية: ${versionStamp()}</span>
  <span class="appUpdateStatus appUpdate-${appUpdateState.phase}" role="status" aria-live="polite">${esc(appUpdateState.message)}</span>${checked}</div>
  <button class="primary appUpdateBtn" id="appUpdateBtn" ${busy?'disabled':''}>${appUpdateButtonLabel()}</button>
 </section>`;
}
function setAppUpdateState(patch){
 appUpdateState=Object.assign({},appUpdateState,patch);
 if(typeof render==='function'&&document.getElementById('app'))render(true);
}
function bindAppUpdate(){
 const btn=document.getElementById('appUpdateBtn');
 if(!btn)return;
 btn.onclick=()=>{
  if(appUpdateState.phase==='available')applyAppUpdate();
  else checkForAppUpdate(true);
 };
}
function cleanAppUpdateUrl(){
 try{
  const url=new URL(location.href);
  if(url.searchParams.has('appUpdated')){
   url.searchParams.delete('appUpdated');
   history.replaceState(null,'',url.pathname+(url.search?url.search:'')+url.hash);
  }
 }catch(e){}
}
function restoreAppUpdateMarker(){
 cleanAppUpdateUrl();
 try{
  const raw=sessionStorage.getItem(APP_UPDATE_PENDING_KEY);
  if(!raw)return;
  sessionStorage.removeItem(APP_UPDATE_PENDING_KEY);
  const pending=JSON.parse(raw);
  if(pending&&Number(pending.targetBuild)>0&&APP_BUILD>=Number(pending.targetBuild)){
   appUpdateState={phase:'updated',message:'تم تحديث النسخة إلى آخر إصدار ✓',remoteBuild:APP_BUILD,remoteStamp:versionStamp(),checkedAt:null,justUpdated:true};
  }else if(pending&&Number(pending.targetBuild)>APP_BUILD){
   appUpdateState={phase:'available',message:'لم يكتمل التحديث بعد. اضغط «تحديث النسخة الآن» لإكماله.',remoteBuild:Number(pending.targetBuild),remoteStamp:'',checkedAt:null,justUpdated:false};
  }
 }catch(e){}
}
restoreAppUpdateMarker();
async function fetchLatestAppBuild(){
 const indexUrl=new URL(appBasePath()+'index.html',location.href);
 indexUrl.searchParams.set('app-update-check',String(Date.now()));
 const res=await fetch(indexUrl.href,{cache:'no-store',credentials:'same-origin',headers:{'Cache-Control':'no-cache'}});
 if(!res.ok)throw new Error('رد الخادم '+res.status);
 const html=await res.text();
 const match=html.match(/app\.js\?v=(\d+)/);
 if(!match)throw new Error('لم يظهر رقم بناء النسخة المنشورة');
 const build=parseInt(match[1],10);
 let stamp='';
 if(build>APP_BUILD){
  try{
   const appUrl=new URL(appBasePath()+'app.js',location.href);
   appUrl.searchParams.set('v',String(build));
   appUrl.searchParams.set('app-update-check',String(Date.now()));
   const appRes=await fetch(appUrl.href,{cache:'no-store',credentials:'same-origin',headers:{'Cache-Control':'no-cache'}});
   if(appRes.ok){
    const js=await appRes.text();
    const versionMatch=js.match(/const APP_VERSION\s*=\s*(\d+)/);
    const markMatch=js.match(/const APP_MARK\s*=\s*'([^']+)'/);
    if(versionMatch)stamp='الإصدار '+String(versionMatch[1]).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d])+(markMatch?' · '+markMatch[1]:'');
   }
  }catch(e){}
 }
 return {build:build,stamp:stamp};
}
async function getAppUpdateRegistration(){
 if(!('serviceWorker' in navigator))return null;
 if(appUpdateRegistration)return appUpdateRegistration;
 const reg=await navigator.serviceWorker.register(appBasePath()+'OneSignalSDKWorker.js',{scope:appBasePath(),updateViaCache:'none'});
 appUpdateRegistration=reg;
 reg.addEventListener('updatefound',()=>{
  const worker=reg.installing;
  if(!worker)return;
  worker.addEventListener('statechange',()=>{
   if(worker.state==='installed'&&navigator.serviceWorker.controller&&appUpdateState.phase!=='updating'){
    setAppUpdateState({phase:'available',message:'يوجد تحديث جديد جاهز. اضغط «تحديث النسخة الآن» لتطبيقه.'});
   }
  });
 });
 return reg;
}
function appUpdateCheckedTime(){
 try{return new Date().toLocaleTimeString('ar',{hour:'2-digit',minute:'2-digit'})}catch(e){return ''}
}
async function checkForAppUpdate(manual){
 if(appUpdatePromise)return appUpdatePromise;
 appUpdatePromise=(async()=>{
  setAppUpdateState({phase:'checking',message:appUpdateState.justUpdated?'تم تحديث النسخة إلى آخر إصدار ✓ — جارٍ التأكد أنه لا يوجد أحدث منه…':'جارٍ التحقق من آخر إصدار…'});
  try{
   const latest=await fetchLatestAppBuild();
   let reg=null;
   try{reg=await getAppUpdateRegistration();if(reg)await reg.update()}catch(e){}
   const checkedAt=appUpdateCheckedTime();
   if(latest.build>APP_BUILD||(reg&&reg.waiting)){
    setAppUpdateState({phase:'available',remoteBuild:latest.build,remoteStamp:latest.stamp,checkedAt:checkedAt,justUpdated:false,
     message:latest.stamp?'يوجد تحديث جديد: '+latest.stamp+'. اضغط «تحديث النسخة الآن» لتطبيقه.':'يوجد تحديث جديد جاهز. اضغط «تحديث النسخة الآن» لتطبيقه.'});
   }else if(appUpdateState.justUpdated){
    setAppUpdateState({phase:'updated',remoteBuild:latest.build,remoteStamp:versionStamp(),checkedAt:checkedAt,message:'تم تحديث النسخة إلى آخر إصدار ✓'});
   }else{
    setAppUpdateState({phase:'latest',remoteBuild:latest.build,remoteStamp:versionStamp(),checkedAt:checkedAt,message:'النسخة محدثة إلى آخر إصدار ✓'});
   }
  }catch(e){
   const reason=(e&&e.message)?e.message:String(e);
   setAppUpdateState({phase:'error',checkedAt:appUpdateCheckedTime(),message:'تعذّر التحقق من التحديث الآن. تحقق من الاتصال واضغط الزر للمحاولة مجددًا. ('+reason+')'});
  }
 })().finally(()=>{appUpdatePromise=null});
 return appUpdatePromise;
}
function waitForAppWorker(reg,timeoutMs){
 return new Promise(resolve=>{
  if(!reg){resolve(false);return}
  let done=false;
  const finish=value=>{if(!done){done=true;resolve(value)}};
  const timer=setTimeout(()=>finish(false),timeoutMs||8000);
  const finishAndClear=value=>{clearTimeout(timer);finish(value)};
  const watch=worker=>{
   if(!worker)return false;
   if(worker.state==='activated'){finishAndClear(true);return true}
   worker.addEventListener('statechange',()=>{
    if(worker.state==='activated')finishAndClear(true);
    else if(worker.state==='installed'&&reg.waiting)reg.waiting.postMessage({type:'SKIP_WAITING'});
    else if(worker.state==='redundant')finishAndClear(false);
   });
   return true;
  };
  if(reg.waiting){
   reg.waiting.postMessage({type:'SKIP_WAITING'});
   watch(reg.waiting);
  }else if(reg.installing){
   watch(reg.installing);
  }else{
   finishAndClear(true);
  }
  if('serviceWorker' in navigator){
   navigator.serviceWorker.addEventListener('controllerchange',()=>finishAndClear(true),{once:true});
  }
 });
}
async function applyAppUpdate(){
 if(appUpdateState.phase==='checking'||appUpdateState.phase==='updating')return;
 setAppUpdateState({phase:'updating',message:'جارٍ تنزيل التحديث وتطبيقه… لا تغلق التطبيق.'});
 try{
  const latest=await fetchLatestAppBuild();
  let reg=null;
  try{reg=await getAppUpdateRegistration()}catch(e){}
  if(latest.build<=APP_BUILD&&!(reg&&(reg.waiting||reg.installing))){
   setAppUpdateState({phase:'latest',remoteBuild:latest.build,remoteStamp:versionStamp(),checkedAt:appUpdateCheckedTime(),message:'النسخة محدثة إلى آخر إصدار ✓'});
   return;
  }
  try{
   if(reg){await reg.update();await waitForAppWorker(reg,8000)}
  }catch(e){/* إعادة التحميل برابط جديد قد تجلب النسخة المنشورة حتى لو تأخر عامل الخدمة */}
  try{sessionStorage.setItem(APP_UPDATE_PENDING_KEY,JSON.stringify({targetBuild:Math.max(latest.build,APP_BUILD),at:Date.now()}))}catch(e){}
  appUpdateReloading=true;
  const url=new URL(location.href);
  url.searchParams.set('appUpdated',String(Date.now()));
  location.replace(url.href);
 }catch(e){
  const reason=(e&&e.message)?e.message:String(e);
  setAppUpdateState({phase:'error',checkedAt:appUpdateCheckedTime(),message:'تعذّر تطبيق التحديث الآن. تحقق من الاتصال واضغط الزر للمحاولة مجددًا. ('+reason+')'});
 }
}
function initAppUpdate(){
 if('serviceWorker' in navigator){
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
   if(appUpdateReloading)return;
   if(appUpdateState.phase!=='updating'&&appUpdateState.phase!=='checking')checkForAppUpdate(false);
  });
 }
 checkForAppUpdate(false);
}
/* المظهر: فاتح/غامق ولوحات ألوان، يُحفظ على الجهاز فقط */
const PALETTES={navy:'كحلي وذهبي',olive:'زيتوني',burgundy:'عنابي',teal:'فيروزي',plum:'بنفسجي',slate:'رمادي أزرق',blackgold:'أسود وذهبي',burgundywhite:'كرمة العهد · خمري غامق وأبيض'};
function loadTheme(){try{const t=JSON.parse(localStorage.getItem(THEME_KEY)||'null');if(t&&(t.mode==='light'||t.mode==='dark')&&PALETTES[t.palette])return t}catch(e){}return {mode:'light',palette:'navy'}}
let theme=loadTheme();
function applyTheme(){document.documentElement.dataset.theme=theme.mode;document.documentElement.dataset.palette=theme.palette;document.documentElement.style.colorScheme=theme.mode;try{const meta=document.querySelector('meta[name="theme-color"]');const brand=getComputedStyle(document.documentElement).getPropertyValue('--brand').trim();if(meta&&brand)meta.setAttribute('content',brand)}catch(e){}try{localStorage.setItem(THEME_KEY,JSON.stringify(theme))}catch(e){}}
function themeHTML(){return `<div class="card"><h3>المظهر والألوان</h3>
<p class="note">اختيارك يُحفظ على هذا الجهاز.</p>
<div class="row"><button class="small ${theme.mode==='light'?'themeSel':''}" id="themeLightBtn">☀ مظهر فاتح</button><button class="small ${theme.mode==='dark'?'themeSel':''}" id="themeDarkBtn">☾ مظهر غامق</button></div>
<h3>لوحة الألوان</h3><div class="paletteGrid">${Object.keys(PALETTES).map(k=>`<button class="paletteBtn pal-${k} ${theme.palette===k?'themeSel':''}" data-palette="${k}"><span class="palSwatch"></span>${PALETTES[k]}${theme.palette===k?' ✓':''}</button>`).join('')}</div></div>`}
function bindTheme(){
 const l=document.getElementById('themeLightBtn'),d=document.getElementById('themeDarkBtn');
 if(l)l.onclick=()=>{theme.mode='light';applyTheme();render(true);};
 if(d)d.onclick=()=>{theme.mode='dark';applyTheme();render(true);};
 document.querySelectorAll('[data-palette]').forEach(b=>b.onclick=()=>{theme.palette=b.dataset.palette;applyTheme();render(true);});
}
applyTheme();
const SB_URL='https://ucswynbqdrugqgumtgrr.supabase.co';
const SB_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjc3d5bmJxZHJ1Z3FndW10Z3JyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg0NjE1NzIsImV4cCI6MjExNDAzNzU3Mn0.ERFtZsNO4AD-8KttgETq3PsefvR33DeHHguaPqN3mAI';
const REGISTRY_ROW='at-jesus-feet-churches-registry';
let churchCtx=null;try{churchCtx=JSON.parse(localStorage.getItem(CTX_KEY)||'null')}catch(e){}
let ROW_ID=churchCtx&&churchCtx.churchId?'ajf-church-'+churchCtx.churchId:null; // صف بيانات كل كنيسة منفصل تمامًا
let registry=null; // {founder:{code,pinHash,pinSalt,_u},churches:[بيانات وصفية بلا رمز راعٍ ولا تجزئته],deletedChurches:[]}
let founderSession=false; // جلسة المؤسس محفوظة على هذا الجهاز حتى تسجيل الخروج الصريح
let founderCred=null; // {code,pin} أثناء جلسة المؤسس، يُحفظ على الجهاز لتبقى الجلسة
let sessionCred=null; // {code,pin,role} أثناء جلسة الراعي/العضو، يُحفظ على الجهاز لتبقى الجلسة
// بقرار المستخدم في 2026-12-30: الجلسة تبقى مسجلة عند إعادة فتح التطبيق،
// ولا تنتهي إلا بزر تسجيل الخروج الصريح (أو تغيّر الرمز/إيقاف الكنيسة).
function saveSessionCred(){try{if(sessionCred&&churchCtx)localStorage.setItem(SESSION_KEY,JSON.stringify({code:sessionCred.code,pin:sessionCred.pin,role:sessionCred.role,churchId:churchCtx.churchId,linkSlug:churchCtx.linkSlug||'',churchCode:churchCtx.churchCode||''}))}catch(e){}}
function clearSessionCred(){try{localStorage.removeItem(SESSION_KEY)}catch(e){}}
function saveFounderCred(){try{if(founderCred)localStorage.setItem(FOUNDER_KEY,JSON.stringify(founderCred))}catch(e){}}
function clearFounderCred(){try{localStorage.removeItem(FOUNDER_KEY)}catch(e){}}
let founderExists=null; // من بيانات وصفية غير حساسة عبر الوسيط قبل الدخول
let pendingPastorInvite=null; // رسالة دعوة الراعي برمزه، تظهر مرة واحدة بعد إنشاء الكنيسة ثم تُمسح
let pendingChurchSeeds={}; // بذرة صف كنيسة فشل إنشاؤها/التراجع عنها، بالذاكرة فقط لإتمام الإنشاء
let editChurchId=null;
let memberPinTransient={}; // رمز عضو عُيّن في هذه الجلسة، بالذاكرة فقط ليظهر في دعوته مرة واحدة
let restoreState=null; // ملف نسخة احتياطية مفكوك بالذاكرة بانتظار تأكيد صريح
let restoreReport=null;
let registryMigrationPending=false;
let showShareAppForm=false; // خيار «مشاركة التطبيق» عند المؤسس وحده
function normalizeChurchSlug(v){return String(v||'').trim().toLowerCase().replace(/[^a-z0-9-]/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'').slice(0,40)}
function validChurchSlug(v){return /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])?$/.test(v||'')}
function churchSlug(c){return normalizeChurchSlug(c&&(c.linkSlug||c.churchCode||c.id))}
let linkChurchSlug='';try{linkChurchSlug=normalizeChurchSlug(new URLSearchParams(location.search).get('church'))}catch(e){}
let linkChurch=null;
let linkChurchState=linkChurchSlug?'loading':'none'; // none|loading|found|invalid|error
function appLink(){return location.origin+appBasePath()}
function churchLink(c){const slug=typeof c==='string'?normalizeChurchSlug(c):churchSlug(c);return appLink()+(slug?'?church='+encodeURIComponent(slug):'')}
function currentChurchLink(){
 if(linkChurch)return churchLink(linkChurch);
 if(churchCtx&&(churchCtx.linkSlug||churchCtx.churchCode))return churchLink(churchCtx.linkSlug||churchCtx.churchCode);
 if(linkChurchSlug)return churchLink(linkChurchSlug);
 return appLink();
}
function normalizePastorName(v){return String(v||'').trim().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[إأآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ')}
let dynamicManifestUrl='';
function applyChurchIdentity(c){
 const name=c&&c.churchName?c.churchName:'';
 document.title=name?'عند قدمي يسوع — '+name:'عند قدمي يسوع';
 let meta=document.querySelector('meta[name="apple-mobile-web-app-title"]');
 if(!meta){meta=document.createElement('meta');meta.name='apple-mobile-web-app-title';document.head.appendChild(meta)}
 meta.content=name||'عند قدمي يسوع';
 const link=document.querySelector('link[rel="manifest"]');
 if(!link)return;
 if(!name){link.href='manifest.webmanifest';return}
 // مانيفست خاص بالكنيسة حتى يظهر اسمها عند التثبيت ويبدأ التطبيق من رابطها الخاص
 const base=appBasePath();
 const manifest={name:'عند قدمي يسوع — '+name,short_name:name,lang:'ar',dir:'rtl',id:churchLink(c),start_url:churchLink(c),scope:location.origin+base,display:'standalone',background_color:'#0b2440',theme_color:'#0b2440',description:'نحو خدمة أفضل · فكرة Samuel Samaan — '+name,
 icons:[96,144,192,384,512].map(n=>({src:location.origin+base+'icons/icon-'+n+'.png',sizes:n+'x'+n,type:'image/png',purpose:'any'})).concat([{src:location.origin+base+'icons/maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}])};
 try{
  const url=URL.createObjectURL(new Blob([JSON.stringify(manifest)],{type:'application/manifest+json'}));
  if(dynamicManifestUrl)URL.revokeObjectURL(dynamicManifestUrl);
  dynamicManifestUrl=url;link.href=url;
 }catch(e){/* يبقى المانيفست العام عند تعذر إنشاء الخاص */}
}
async function resolveLinkChurch(){
 if(!linkChurchSlug){linkChurch=null;linkChurchState='none';return null}
 linkChurchState='loading';
 const res=await loadMeta({slug:linkChurchSlug});
 if(!res.ok){linkChurchState='error';return null}
 linkChurch=res.meta||null;
 linkChurchState=linkChurch?'found':'invalid';
 if(linkChurch)applyChurchIdentity(linkChurch);
 return linkChurch;
}
function churchCodeOf(c){return c?c.churchCode:''}
const DEFAULT_SERVICES=['الرياضة الروحية','الوعظ','الترنيم','العزف','الميديا','الاستقبال','الشبيبة الناشئة','الشبيبة الثانوية','الشبيبة الجامعية','خدمة الأولاد','التصوير'];
const ROLES=['الترنيم','الوعظ','العزف','الميديا','التصوير','الاستقبال','الأولاد'];
const ROLE_SERVICE={'الأولاد':'خدمة الأولاد'};
const MONTHS_AR=['كانون الثاني','شباط','آذار','نيسان','أيار','حزيران','تموز','آب','أيلول','تشرين الأول','تشرين الثاني','كانون الأول'];
function sbHeaders(extra){return Object.assign({'apikey':SB_KEY,'Authorization':'Bearer '+SB_KEY,'Content-Type':'application/json'},extra||{})}
function nowISO(){return new Date().toISOString()}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,10)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
/* SECURITY-CORE-START */
/* ---------- حماية الرموز: تجزئة SHA-256 بملح عشوائي لكل شخص ----------
   لا PIN واضح في البيانات المتزامنة ولا localStorage: يُحفظ pinHash+pinSalt
   فقط. التجزئة عبر WebCrypto، وبديلها عند غيابه تنفيذ SHA-256 نقي بنفس
   الناتج. الرمز نفسه يبقى باعتماد الجلسة بالذاكرة فقط أثناء الجلسة. */
function bytesToHex(bytes){return Array.from(bytes).map(b=>b.toString(16).padStart(2,'0')).join('')}
function randomSalt(){
 try{
  const a=new Uint8Array(16);crypto.getRandomValues(a);return bytesToHex(a);
 }catch(e){
  let out='';for(let i=0;i<32;i++)out+='0123456789abcdef'[Math.floor(Math.random()*16)];
  return out+Date.now().toString(16);
 }
}
function sha256HexFallback(text){
 const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
 let bytes;
 try{bytes=new TextEncoder().encode(text)}catch(e){bytes=Uint8Array.from(unescape(encodeURIComponent(text)).split('').map(c=>c.charCodeAt(0)))}
 const bitLen=bytes.length*8;
 const padded=new Uint8Array((((bytes.length+9+63)>>6)<<6));
 padded.set(bytes);padded[bytes.length]=0x80;
 const view=new DataView(padded.buffer);
 view.setUint32(padded.length-4,bitLen>>>0);
 view.setUint32(padded.length-8,Math.floor(bitLen/4294967296));
 let h=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
 const rotr=(x,n)=>((x>>>n)|(x<<(32-n)))>>>0;
 const w=new Uint32Array(64);
 for(let off=0;off<padded.length;off+=64){
  for(let i=0;i<16;i++)w[i]=view.getUint32(off+i*4);
  for(let i=16;i<64;i++){
   const s0=(rotr(w[i-15],7)^rotr(w[i-15],18)^(w[i-15]>>>3))>>>0;
   const s1=(rotr(w[i-2],17)^rotr(w[i-2],19)^(w[i-2]>>>10))>>>0;
   w[i]=(w[i-16]+s0+w[i-7]+s1)>>>0;
  }
  let[a,b,c,d,e,f,g,hh]=h;
  for(let i=0;i<64;i++){
   const S1=(rotr(e,6)^rotr(e,11)^rotr(e,25))>>>0;
   const ch=((e&f)^(~e&g))>>>0;
   const t1=(hh+S1+ch+K[i]+w[i])>>>0;
   const S0=(rotr(a,2)^rotr(a,13)^rotr(a,22))>>>0;
   const maj=((a&b)^(a&c)^(b&c))>>>0;
   const t2=(S0+maj)>>>0;
   hh=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;
  }
  h=[(h[0]+a)>>>0,(h[1]+b)>>>0,(h[2]+c)>>>0,(h[3]+d)>>>0,(h[4]+e)>>>0,(h[5]+f)>>>0,(h[6]+g)>>>0,(h[7]+hh)>>>0];
 }
 return h.map(x=>x.toString(16).padStart(8,'0')).join('');
}
async function sha256Hex(text){
 try{
  if(crypto&&crypto.subtle&&crypto.subtle.digest){
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
   return bytesToHex(new Uint8Array(digest));
  }
 }catch(e){/* البديل النقي أدناه بنفس الناتج */}
 return sha256HexFallback(text);
}
async function hashPinWithSalt(pin,salt){return sha256Hex(String(salt)+':'+String(pin))}
async function makePinCredential(pin){
 const pinSalt=randomSalt();
 return {pinHash:await hashPinWithSalt(pin,pinSalt),pinSalt:pinSalt};
}
async function verifyPersonPin(person,pin){
 if(!person||!pin)return false;
 if(person.pinHash&&person.pinSalt)return (await hashPinWithSalt(pin,person.pinSalt))===person.pinHash;
 if(person.pin!==undefined&&person.pin!==null&&String(person.pin)!=='')return String(person.pin)===String(pin);
 return false;
}
// ترحيل رمز واضح قديم إلى تجزئة وحذف الحقل الواضح. يعيد true إن غيّر شيئًا.
async function migratePersonPin(person){
 if(!person||typeof person!=='object')return false;
 let changed=false;
 if(person.pin!==undefined&&person.pin!==null&&String(person.pin)!==''){
  if(!(person.pinHash&&person.pinSalt)){
   const cred=await makePinCredential(String(person.pin));
   person.pinHash=cred.pinHash;person.pinSalt=cred.pinSalt;
  }
  changed=true;
 }
 if('pin' in person){delete person.pin;changed=true}
 return changed;
}
async function migrateDbPins(data){
 if(!data||typeof data!=='object')return false;
 let changed=false;
 if(await migratePersonPin(data.pastor))changed=true;
 if(Array.isArray(data.members))for(const m of data.members){if(await migratePersonPin(m))changed=true}
 if(data.session&&'pin' in data.session){delete data.session.pin;changed=true}
 return changed;
}
function stripPlainPins(value){
 if(Array.isArray(value)){value.forEach(stripPlainPins);return value}
 if(value&&typeof value==='object'){
  for(const k of Object.keys(value)){
   if(k==='pin')delete value[k];
   else stripPlainPins(value[k]);
  }
 }
 return value;
}
function hasPlainPinClient(value){
 if(Array.isArray(value))return value.some(hasPlainPinClient);
 if(value&&typeof value==='object'){
  for(const k of Object.keys(value)){
   if(k==='pin'&&value[k]!==null&&value[k]!==undefined&&String(value[k])!=='')return true;
   if(hasPlainPinClient(value[k]))return true;
  }
 }
 return false;
}
/* ---------- نسخة احتياطية كاملة مشفّرة AES-GCM بمفتاح PBKDF2 ----------
   كلمة سر التصدير يختارها المؤسس ولا تُحفظ في أي مكان. فك التشفير على
   جهازه فقط؛ كلمة خاطئة أو ملف تالف يفشل فك التشفير فلا يتغير شيء. */
function bytesToBase64(bytes){
 let bin='';const chunk=0x8000;
 for(let i=0;i<bytes.length;i+=chunk)bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+chunk));
 return btoa(bin);
}
function base64ToBytes(b64){
 const bin=atob(String(b64||''));
 const out=new Uint8Array(bin.length);
 for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);
 return out;
}
async function deriveBackupKey(password,salt,iterations){
 const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey(
  {name:'PBKDF2',salt:salt,iterations:iterations,hash:'SHA-256'},
  material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function encryptBackupPayload(payload,password){
 const salt=new Uint8Array(16);crypto.getRandomValues(salt);
 const iv=new Uint8Array(12);crypto.getRandomValues(iv);
 const iterations=210000;
 const key=await deriveBackupKey(password,salt,iterations);
 const plain=new TextEncoder().encode(JSON.stringify(payload));
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv:iv},key,plain);
 return {
  kind:'at-jesus-feet-churches-backup-file',version:1,appVersion:1,
  stamp:payload.stamp||'',exportedAt:payload.exportedAt||null,
  kdf:{name:'PBKDF2',hash:'SHA-256',iterations:iterations,salt:bytesToBase64(salt)},
  cipher:{name:'AES-GCM',iv:bytesToBase64(iv)},
  data:bytesToBase64(new Uint8Array(cipher))
 };
}
async function decryptBackupEnvelope(envelope,password){
 if(!envelope||envelope.kind!=='at-jesus-feet-churches-backup-file'||!envelope.kdf||!envelope.cipher||!envelope.data)
  throw new Error('هذا الملف ليس ملف نسخة احتياطية من هذا التطبيق.');
 const salt=base64ToBytes(envelope.kdf.salt);
 const iv=base64ToBytes(envelope.cipher.iv);
 const iterations=Number(envelope.kdf.iterations)||210000;
 const key=await deriveBackupKey(password,salt,iterations);
 let plain;
 try{
  plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:iv},key,base64ToBytes(envelope.data));
 }catch(e){
  throw new Error('كلمة سر الملف غير صحيحة أو الملف تالف؛ لم يتغير أي شيء.');
 }
 const payload=JSON.parse(new TextDecoder().decode(plain));
 const problem=validateBackupPayload(payload);
 if(problem)throw new Error(problem+' لم يتغير أي شيء.');
 return payload;
}
function validateBackupPayload(payload){
 if(!payload||payload.kind!=='at-jesus-feet-churches-backup-data')return 'محتوى النسخة الاحتياطية غير صالح.';
 if(!payload.registry||!payload.registry.founder||!payload.registry.founder.code)return 'سجل المؤسس ناقص في النسخة الاحتياطية.';
 if(!Array.isArray(payload.registry.churches))return 'قائمة الكنائس ناقصة في النسخة الاحتياطية.';
 if(!Array.isArray(payload.churches))return 'بيانات الكنائس ناقصة في النسخة الاحتياطية.';
 for(const row of payload.churches){
  if(!row||!/^ajf-church-[A-Za-z0-9_-]+$/.test(String(row.rowId||'')))return 'صف كنيسة غير صالح في النسخة الاحتياطية.';
  if(row.data!==null&&row.data!==undefined&&typeof row.data!=='object')return 'بيانات كنيسة غير صالحة في النسخة الاحتياطية.';
 }
 return '';
}
/* SECURITY-CORE-END */
/* ---------- وسيط بيانات الكنائس: كل قراءة/كتابة عبره باعتماد الجلسة ----------
   لا قراءة ولا كتابة مباشرة بمفتاح anon، ولا رجوع صامت إليه عند فشل
   الوسيط؛ الفشل يظهر بسببِه ويبقى الحفظ المحلي منتظرًا المزامنة. */
const GATEWAY_FUNCTION='church-data-gateway';
async function gateway(payload){
 try{
  const r=await fetch(SB_URL+'/functions/v1/'+GATEWAY_FUNCTION,{method:'POST',headers:sbHeaders(),body:JSON.stringify(payload)});
  const data=await r.json().catch(()=>({}));
  if(r.ok&&data.ok)return Object.assign({ok:true,status:r.status},data);
  return {ok:false,status:r.status,reason:data.reason||('http-'+r.status),
   detail:data.detail||(r.status===404?'وسيط بيانات الكنائس غير منشور بعد على Supabase (HTTP 404)؛ لا تُقرأ البيانات ولا تُكتب بدونه.':'ردّ وسيط بيانات الكنائس بـ HTTP '+r.status+'.')};
 }catch(e){
  return {ok:false,status:0,reason:'network',detail:'لا يوجد اتصال الآن للوصول إلى وسيط بيانات الكنائس.'};
 }
}
async function loadMeta(query){
 const res=await gateway(Object.assign({action:'meta'},query||{}));
 if(res.ok)founderExists=!!res.founderExists;
 return res;
}
function defaultServices(){return DEFAULT_SERVICES.map((name,i)=>({id:'svc-'+i,name:name,_u:null}))}
function seed(){return {pastor:null,members:[],services:defaultServices(),deletedServices:[],settings:{churchName:'',country:'',city:'',churchCode:'',churchId:'',roleServices:{},_u:null},schedule:{month:currentMonth(),months:{},_u:null},notifications:[],gallery:[],deletedGallery:[],deletedMembers:[],deletedNotifs:[],deletedReplies:[],pushRequests:[],deletedPushRequests:[],session:null,_rev:0}}
function servicesList(){return (db.services||[]).map(x=>x.name)}
function churchName(){return (db.settings&&db.settings.churchName)||(linkChurch&&linkChurch.churchName)||(churchCtx&&churchCtx.churchName)||'تنظيم خدمة الكنائس'}
function churchPlace(){const st=(db.settings&&db.settings.churchName)?db.settings:(linkChurch||churchCtx||{});return [st.city,st.country].filter(Boolean).join('، ')}
function currentMonth(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')}
function validMonth(m){return /^\d{4}-(0[1-9]|1[0-2])$/.test(m||'')}
function sundays(month){
 if(!validMonth(month))month=currentMonth();
 const[y,m]=month.split('-').map(Number);const out=[];const d=new Date(y,m-1,1);
 while(d.getMonth()===m-1){if(d.getDay()===0)out.push(y+'-'+String(m).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'));d.setDate(d.getDate()+1)}
 return out;
}
function normalize(d){
 const base=seed();const out=Object.assign(base,(d&&typeof d==='object')?d:{});
 if(!Array.isArray(out.services))out.services=defaultServices();
 const seenSvc=new Set();
 out.services=out.services.filter(x=>x&&x.id&&x.name&&!seenSvc.has(x.name)&&seenSvc.add(x.name))
  .map(x=>({id:String(x.id),name:String(x.name),_u:x._u||null}));
 if(!Array.isArray(out.deletedServices))out.deletedServices=[];
 if(!out.settings||typeof out.settings!=='object')out.settings=base.settings;
 if(!out.settings.roleServices||typeof out.settings.roleServices!=='object')out.settings.roleServices={};
 out.settings.churchName=out.settings.churchName||'';out.settings.country=out.settings.country||'';out.settings.city=out.settings.city||'';out.settings.churchCode=out.settings.churchCode||'';out.settings.churchId=out.settings.churchId||'';
 if(out.session&&typeof out.session==='object')delete out.session.pin; // لا رمز جلسة محفوظ أبدًا
 const svcNames=out.services.map(x=>x.name);
 if(!Array.isArray(out.members))out.members=[];
 out.members=out.members.filter(x=>x&&x.id).map(x=>Object.assign({services:[],role:'member',joinedAt:null,lastLogin:null,lastSeen:null,presenceAt:null,notifSeenAt:null,_u:null},x,{role:'member',services:Array.isArray(x.services)?x.services.filter(s=>svcNames.includes(s)):[]}));
 if(!Array.isArray(out.notifications))out.notifications=[];
 out.notifications=out.notifications.filter(n=>n&&n.id).map(n=>Object.assign({target:'الكل',targetPersonId:null,text:'',at:null,_u:null,replies:[]},n,{replies:Array.isArray(n.replies)?n.replies.filter(r=>r&&r.id):[]}));
 if(!Array.isArray(out.gallery))out.gallery=[];
 out.gallery=out.gallery.filter(g=>g&&g.id&&typeof g.dataUrl==='string'&&/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(g.dataUrl)&&g.dataUrl.length<=600000)
  .map(g=>({id:String(g.id),title:String(g.title||''),dataUrl:g.dataUrl,at:g.at||null,_u:g._u||g.at||null}));
 if(!Array.isArray(out.deletedGallery))out.deletedGallery=[];
 if(!Array.isArray(out.deletedMembers))out.deletedMembers=[];
 if(!Array.isArray(out.deletedNotifs))out.deletedNotifs=[];
 if(!Array.isArray(out.deletedReplies))out.deletedReplies=[];
 if(!Array.isArray(out.pushRequests))out.pushRequests=[];
 out.pushRequests=trimPushRequests(out.pushRequests.filter(x=>x&&x.id&&x.text).map(x=>Object.assign({kind:'member-reply',sourceId:null,notificationId:null,fromMemberId:null,fromName:'',dutyMonth:null,dutyDate:null,dutyRole:null,at:null,_u:null,status:'pending',claimedBy:null,claimedAt:null,attempts:0,nextAttemptAt:null,lastError:null,sentAt:null,recipients:null,sentVia:null},x,{text:String(x.text).slice(0,300),status:x.status==='sent'?'sent':'pending'})));
 if(!Array.isArray(out.deletedPushRequests))out.deletedPushRequests=[];
 if(!out.schedule||typeof out.schedule!=='object')out.schedule=base.schedule;
 if(!validMonth(out.schedule.month))out.schedule.month=currentMonth();
 if(!out.schedule.months||typeof out.schedule.months!=='object')out.schedule.months={};
 // ترحيل الصيغة القديمة schedule.rows إلى months[month]
 if(Array.isArray(out.schedule.rows)&&out.schedule.rows.length&&!out.schedule.months[out.schedule.month]){
  out.schedule.months[out.schedule.month]=out.schedule.rows;
 }
 delete out.schedule.rows;
 Object.keys(out.schedule.months).forEach(mk=>{
  if(!validMonth(mk)){delete out.schedule.months[mk];return}
  const rows=Array.isArray(out.schedule.months[mk])?out.schedule.months[mk]:[];
  const byDate={};rows.forEach(r=>{if(r&&r.date)byDate[r.date]=r});
  out.schedule.months[mk]=sundays(mk).map(date=>{
   const r=byDate[date]||{};
   const assignments={};const responses={};
   ROLES.forEach(role=>{
    let v=(r.assignments&&r.assignments[role])||'';
    // ترحيل التعيين بالاسم إلى رقم العضو
    if(v&&!out.members.some(x=>x.id===v)){const byName=out.members.find(x=>x.name===v);v=byName?byName.id:''}
    assignments[role]=v;
    const resp=r.responses&&r.responses[role];
    if(resp&&v&&resp.memberId===v&&(resp.status==='confirmed'||resp.status==='apologized'))responses[role]=resp;
   });
   return {date:date,assignments:assignments,responses:responses,_u:r._u||null};
  });
 });
 if(out.pastor&&typeof out.pastor!=='object')out.pastor=null;
 if(typeof out._rev!=='number')out._rev=0;
 return out;
}
function load(){try{const raw=localStorage.getItem(KEY);return raw?normalize(JSON.parse(raw)):null}catch(e){return null}}
let db=load()||seed();
let stack=[{screen:'home'}];
let installPrompt=null;
let viewMonth=null; // شهر المناسبات المعروض محليًا (للعضو لا يُحفظ مركزيًا)
let sessionGen=0; // يبطل نبضات الحضور بعد الخروج
let authGate=null; // null=بوابة الدخول | 'pastor'=دخول الراعي | 'member'=دخول العضو
let authError=''; // تبقى رسالة خطأ الدخول ظاهرة رغم إعادة الرسم بالمزامنة
let editNotifId=null,editReplyId=null;
let pendingGalleryFile=null,pendingGalleryPreview=''; // الصورة المختارة محفوظة بالذاكرة حتى لا تمسحها إعادة رسم بالخلفية
function setAuthError(msg){authError=msg;const e=document.getElementById('authErr');if(e)e.textContent=msg}
const busyActions=new Set();
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;render(true)});
function persist(){try{localStorage.setItem(KEY,JSON.stringify(stripPlainPins(JSON.parse(JSON.stringify(db)))))}catch(e){}}
/* ---------- إشعارات OneSignal الفورية ---------- */
const ONESIGNAL_APP_ID='3ff4f560-d425-4529-8902-74e48b778537';
const PUSH_KEY_STORAGE='at-jesus-feet-shared-onesignal-rest-key'; // مفتاح واحد مشترك بين نسخ «عند قدمي يسوع» الأربع على نفس الجهاز والمتصفح
const PUSH_KEY_LEGACY=['at-jesus-feet-onesignal-rest-key','at-jesus-feet-churches-onesignal-rest-key'];
const PUSH_PENDING_STORAGE='at-jesus-feet-churches-pending-push';
const PUSH_DISMISS_KEY='at-jesus-feet-churches-push-dismissed';
let pushState=('Notification' in window&&'serviceWorker' in navigator&&'PushManager' in window)?Notification.permission:'unsupported'; // default|granted|denied|subscribed|unsupported — يظهر دائمًا بحالته
let pushError='';
let pushLinkState=''; // '' لم يُتحقق بعد | 'linked' مرتبط برقم التعريف والخدمات | 'failed' فشل الربط وسببه في pushLinkError
let pushLinkError='';
let pushLinkSignature=''; // آخر ربط ناجح (رقم التعريف+الصفة+الخدمات) حتى لا نكرر الوسوم بلا داعٍ
const PUSH_RESULT_STORAGE='at-jesus-feet-churches-last-push-result';
let lastPushResult=null;try{lastPushResult=JSON.parse(localStorage.getItem(PUSH_RESULT_STORAGE)||'null')}catch(e){}
let oneSignalReady=null; // وعد التهيئة الجارية فقط؛ الفشل لا يُحفظ أبدًا حتى تنجح إعادة المحاولة
let oneSignalInstance=null;
function serviceTag(svc){let h=0;const str=String(svc);for(let i=0;i<str.length;i++)h=((h<<5)-h+str.charCodeAt(i))|0;return 'service_'+(h>>>0).toString(36)}
function pushSupported(){return 'Notification' in window&&'serviceWorker' in navigator&&'PushManager' in window}
function appBasePath(){
 // مجلد التطبيق الحالي، مثل /at-jesus-feet/ على GitHub Pages أو / محليًا
 const p=location.pathname;
 return p.endsWith('/')?p:p.slice(0,p.lastIndexOf('/')+1);
}
function loadOneSignalSdk(){
 return new Promise((resolve,reject)=>{
  if(window.OneSignal&&window.OneSignal.init){resolve(window.OneSignal);return}
  window.OneSignalDeferred=window.OneSignalDeferred||[];
  let settled=false;
  const done=os=>{if(!settled){settled=true;resolve(os)}};
  const fail=e=>{if(!settled){settled=true;reject(e)}};
  window.OneSignalDeferred.push(os=>done(os));
  // إن لم يصل SDK خلال المهلة (شبكة بطيئة/محجوبة) نعيد حقن السكربت مرة عند كل محاولة
  setTimeout(()=>{
   if(settled)return;
   if(window.OneSignal&&window.OneSignal.init){done(window.OneSignal);return}
   const s=document.createElement('script');
   s.src='https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
   s.async=true;
   s.onerror=()=>fail(new Error('تعذّر تحميل مكتبة الإشعارات من خادمها (cdn.onesignal.com). تحقق من الاتصال أو مانع الإعلانات.'));
   document.head.appendChild(s);
   setTimeout(()=>{if(!settled)fail(new Error('تأخر تحميل مكتبة الإشعارات. تحقق من الاتصال وحاول مجددًا.'))},15000);
  },6000);
 });
}
async function initOneSignalOnce(){
 if(oneSignalInstance)return oneSignalInstance;
 if(!pushSupported()){pushState='unsupported';return null}
 const OneSignal=await loadOneSignalSdk();
 const base=appBasePath();
 try{
  // توثيق OneSignal الحالي: serviceWorkerPath بلا شرطة مائلة أولى، والنطاق هو مجلد الملف
  await OneSignal.init({
   appId:ONESIGNAL_APP_ID,
   serviceWorkerPath:base.replace(/^\//,'')+'OneSignalSDKWorker.js',
   serviceWorkerParam:{scope:base},
   allowLocalhostAsSecureOrigin:true
  });
 }catch(e){
  const msg=(e&&e.message)?e.message:String(e);
  if(/already initialized/i.test(msg)){oneSignalInstance=OneSignal;refreshPushState(OneSignal);return OneSignal}
  throw new Error('رفضت خدمة الإشعارات التهيئة: '+msg);
 }
 oneSignalInstance=OneSignal;
 pushError='';
 refreshPushState(OneSignal);
 if(OneSignal.User&&OneSignal.User.PushSubscription&&OneSignal.User.PushSubscription.addEventListener)
  OneSignal.User.PushSubscription.addEventListener('change',async()=>{refreshPushState(OneSignal);if(pushState==='subscribed'&&me())await tagPushSubscription();render(true)});
 return OneSignal;
}
function initOneSignal(){
 if(oneSignalInstance)return Promise.resolve(oneSignalInstance);
 if(oneSignalReady)return oneSignalReady;
 oneSignalReady=initOneSignalOnce()
  .catch(e=>{
   pushError=(e&&e.message)?e.message:String(e);
   console.error('[push]',e);
   // عامل التطبيق للتثبيت والعمل دون اتصال حتى لو فشلت خدمة الإشعارات
   if('serviceWorker' in navigator)navigator.serviceWorker.register('OneSignalSDKWorker.js',{scope:'./'}).catch(err=>console.error('[sw]',err));
   return null;
  })
  .finally(()=>{oneSignalReady=null});
 return oneSignalReady;
}
async function initOneSignalWithRetry(attempts){
 let OS=null;
 for(let i=0;i<(attempts||3)&&!OS;i++){
  OS=await initOneSignal();
  if(!OS&&i<(attempts||3)-1)await new Promise(r=>setTimeout(r,1200*(i+1)));
 }
 return OS;
}
function refreshPushState(OS){
 try{
  const opted=OS&&OS.User&&OS.User.PushSubscription&&OS.User.PushSubscription.optedIn;
  if(opted)pushState='subscribed';
  else if('Notification' in window)pushState=Notification.permission;
 }catch(e){}
 return pushState;
}
function pushExternalId(m){return (churchCtx?churchCtx.churchId:'')+':'+String(m.code)}
function pushSignature(m){return [pushExternalId(m),isPastor()?'pastor':'member',(m.services||[]).slice().sort().join('|'),servicesList().join('|')].join('::')}
async function waitForPushSubscription(OS,timeoutMs){
 // الاشتراك يكتمل بشكل غير متزامن بعد optIn؛ لا نحكم بالفشل ولا نربط الوسوم قبل ظهوره فعلًا
 const deadline=Date.now()+(timeoutMs||10000);
 while(Date.now()<deadline){
  const sub=OS&&OS.User&&OS.User.PushSubscription;
  if(sub&&sub.optedIn&&(sub.id||sub.token))return true;
  if(sub&&sub.optedIn&&Date.now()>deadline-8000&&sub.id===undefined&&sub.token===undefined)return true;
  await new Promise(r=>setTimeout(r,400));
 }
 const sub=OS&&OS.User&&OS.User.PushSubscription;
 return !!(sub&&sub.optedIn);
}
async function tagPushSubscription(force){
 const m=me();if(!m)return {ok:false,reason:'no-session'};
 const OS=await initOneSignal();
 if(!OS){pushLinkState='failed';pushLinkError=pushError||'تعذّر تحميل خدمة الإشعارات.';render(true);return {ok:false,reason:'no-sdk',error:pushLinkError}}
 refreshPushState(OS);
 if(pushState!=='subscribed'){
  // لا نربط رقم التعريف والوسوم بمستخدم مجهول قبل اكتمال الاشتراك، وإلا ضاع الربط
  return {ok:false,reason:'not-subscribed'};
 }
 const sig=pushSignature(m);
 if(!force&&pushLinkState==='linked'&&pushLinkSignature===sig)return {ok:true,cached:true};
 try{
  if(!OS.login)throw new Error('مكتبة الإشعارات لا تدعم ربط رقم التعريف (login).');
  await OS.login(pushExternalId(m));
  const tags={member_code:String(m.code),church_id:churchCtx?churchCtx.churchId:'',role:isPastor()?'pastor':'member'};
  servicesList().forEach(svc=>{tags[serviceTag(svc)]=(m.services&&m.services.includes(svc))?'1':'0'});
  if(!OS.User||!OS.User.addTags)throw new Error('مكتبة الإشعارات لا تدعم الوسوم (addTags).');
  await OS.User.addTags(tags);
  // تحقق فعلي من الربط إن أتاحته المكتبة، بدل افتراض النجاح
  const ext=OS.User.externalId;
  if(ext!==undefined&&ext!==null&&String(ext)!==pushExternalId(m))
   throw new Error('لم يثبت ربط رقم التعريف: المسجّل عند خدمة الإشعارات «'+ext+'» بدل «'+m.code+'».');
  if(OS.User.getTags){
   const got=await OS.User.getTags();
   if(got&&((got.member_code!==undefined&&String(got.member_code)!==String(m.code))||(got.church_id!==undefined&&String(got.church_id)!==String(churchCtx?churchCtx.churchId:''))))
    throw new Error('لم تثبت وسوم الكنيسة والخدمات عند خدمة الإشعارات.');
  }
  pushLinkState='linked';pushLinkError='';pushLinkSignature=sig;
  render(true); // لا يبقى الشريط «جارٍ التحقق» بعد ربط مشترك سابق عند الدخول
  return {ok:true};
 }catch(e){
  pushLinkState='failed';pushLinkSignature='';
  pushLinkError=(e&&e.message)?e.message:String(e);
  console.error('[push-link]',e);
  render(true);
  return {ok:false,reason:'link',error:pushLinkError};
 }
}
async function enablePush(btn){
 if('Notification' in window&&Notification.permission==='denied'){pushState='denied';render(true);toast('الإشعارات محظورة من إعدادات المتصفح لهذا الموقع. فعّلها من إعدادات الموقع في المتصفح ثم اضغط إعادة التفعيل.','err');return}
 if(!pushSupported()){toast('هذا المتصفح لا يدعم الإشعارات الفورية. على أندرويد جرّب Chrome، وعلى آيفون ثبّت التطبيق على الشاشة الرئيسية أولًا.','err');return}
 toast('جارٍ تفعيل الإشعارات الفورية…');
 const OS=await initOneSignalWithRetry(3);
 if(!OS){toast(pushError||'تعذّر تحميل خدمة الإشعارات الآن. تحقق من الاتصال وحاول مجددًا.','err');render(true);return}
 try{
  const granted=await OS.Notifications.requestPermission();
  if(!granted&&Notification.permission!=='granted'){
   refreshPushState(OS);render(true);
   toast('لم يُسمح بالإشعارات. فعّلها من إعدادات المتصفح لهذا الموقع.','warn');return;
  }
  if(OS.User&&OS.User.PushSubscription&&OS.User.PushSubscription.optIn)await OS.User.PushSubscription.optIn();
  const opted=await waitForPushSubscription(OS,12000);
  if(!opted){refreshPushState(OS);pushError='سُمح بالإشعارات لكن لم يكتمل الاشتراك عند خدمة الإشعارات خلال المهلة.';render(true);toast(pushError+' اضغط إعادة التفعيل.','warn');return}
  const link=await tagPushSubscription(true);
  refreshPushState(OS);
  try{localStorage.removeItem(PUSH_DISMISS_KEY)}catch(e){}
  render(true);
  if(!link.ok){toast('الاشتراك تم، لكن فشل ربطه برقم تعريفك وخدماتك: '+(link.error||pushLinkError||'')+' اضغط إعادة التفعيل.','err');return}
  pushError='';
  toast('تم تفعيل الإشعارات الفورية وربطها برقم تعريفك وخدماتك ✓');
 }catch(e){pushError=(e&&e.message)?e.message:String(e);console.error('[push]',e);toast('تعذّر تفعيل الإشعارات الفورية: '+pushError,'err');render(true)}
}

async function ensurePushLinkedHere(){
 // قبل أي إشعار تجريبي: تفعيل/إعادة ربط اشتراك هذا الجهاز برقم تعريف
 // الشخص داخل هذه النسخة بالذات. الاشتراك في نسخة أخرى (برقم تعريف بلا
 // معرّف كنيسة مثلًا) لا يكفي، وبدون هذا الربط يرد OneSignal بـ HTTP 200
 // وid فارغ أي لا مشترك مطابق، فلا يصل شيء رغم نجاح الطلب ظاهريًا.
 if(!pushSupported())return {ok:false,detail:'هذا المتصفح لا يدعم الإشعارات الفورية على هذا الجهاز.'};
 if('Notification' in window&&Notification.permission==='denied')
  return {ok:false,detail:'الإشعارات محظورة من إعدادات المتصفح لهذا الموقع. فعّلها من إعدادات الموقع ثم أعد المحاولة.'};
 await enablePush();
 if(pushState==='subscribed'&&pushLinkState==='linked')return {ok:true};
 return {ok:false,detail:pushLinkError||pushError||'لم يكتمل تفعيل الإشعارات الفورية وربطها برقم تعريفك على هذا الجهاز بعد. اضغط «إعادة تفعيل الإشعارات الفورية» ثم أعد الإرسال التجريبي.'};
}
function oneSignalNoRecipientDetail(){
 return 'لا مشترك فوري مطابق بعد: الإشعارات الفورية غير مفعّلة أو غير مرتبطة برقم التعريف على جهاز المستقبِل في هذه النسخة. فعّلها من زر «تفعيل/إعادة تفعيل الإشعارات الفورية» على ذلك الجهاز ثم أعد الإرسال.';
}
function pushBannerHTML(){
 // زر الإشعارات الفورية ظاهر دائمًا بحالته الصحيحة، ولا يختفي بصمت أبدًا
 const states={
  subscribed:['الإشعارات الفورية مفعّلة على هذا الجهاز ✓','إعادة تفعيل الإشعارات الفورية'],
  granted:['الإشعارات مسموحة، اضغط لإتمام الاشتراك حتى تصلك حتى والتطبيق مطفي.','إتمام تفعيل الإشعارات الفورية'],
  denied:['الإشعارات الفورية محظورة من إعدادات المتصفح لهذا الموقع. فعّلها من إعدادات الموقع ثم اضغط إعادة التفعيل.','إعادة تفعيل الإشعارات الفورية'],
  unsupported:['هذا المتصفح لا يدعم الإشعارات الفورية. على أندرويد جرّب Chrome، وعلى آيفون ثبّت التطبيق على الشاشة الرئيسية أولًا.','تفعيل الإشعارات الفورية'],
  default:['فعّل الإشعارات الفورية لتصلك إشعارات الراعي حتى والتطبيق مطفي.','تفعيل الإشعارات الفورية']
 };
 const st=states[pushState]||states.default;
 let main=st[0],btn=st[1];
 if(pushState==='subscribed'&&pushLinkState==='linked')main='الإشعارات الفورية مفعّلة ومرتبطة برقم تعريفك وخدماتك على هذا الجهاز ✓';
 else if(pushState==='subscribed'&&pushLinkState==='failed'){main='الإشعارات مفعّلة على الجهاز، لكن ربطها برقم تعريفك وخدماتك فشل، فلن تصلك الإشعارات الخاصة أو إشعارات خدمتك.';btn='إعادة ربط الإشعارات الفورية'}
 else if(pushState==='subscribed')main='الإشعارات الفورية مفعّلة على هذا الجهاز، وجارٍ التحقق من ربطها برقم تعريفك وخدماتك…';
 const errText=pushLinkState==='failed'&&pushLinkError?pushLinkError:pushError;
 return `<div class="pushBanner"><span>${main}${pushState==='denied'?pushDeniedStepsHTML():''}${errText?'<br><span class="pushErr">سبب الفشل: '+esc(errText)+'</span>':''}</span><span class="row"><button class="primary" id="enablePushBtn">${btn}</button></span></div>`;
}
function pushSettingsHTML(){
 const labels={subscribed:'مفعّلة على هذا الجهاز ✓',granted:'مسموحة، اضغط التفعيل لإتمام الاشتراك',denied:'محظورة من المتصفح — فعّلها من إعدادات المتصفح لهذا الموقع',default:'غير مفعّلة بعد',unsupported:'هذا المتصفح لا يدعمها — جرّب Chrome',unknown:'جارٍ التحقق…'};
 const linkLabel=pushState!=='subscribed'?'غير مرتبط بعد':pushLinkState==='linked'?'مرتبط برقم تعريفك وخدماتك ✓':pushLinkState==='failed'?'فشل الربط برقم تعريفك وخدماتك':'جارٍ التحقق من الربط…';
 const errText2=pushLinkState==='failed'&&pushLinkError?pushLinkError:pushError;
 let html=`<div class="card"><h3>الإشعارات الفورية</h3><p class="sub">الحالة: ${labels[pushState]||labels.unknown}</p><p class="sub">الربط: ${linkLabel}</p>${errText2?`<p class="err">سبب الفشل: ${esc(errText2)}</p>`:''}
 <button class="primary" id="enablePushBtn2">${pushState==='subscribed'?(pushLinkState==='failed'?'إعادة ربط الإشعارات الفورية':'إعادة تفعيل الإشعارات الفورية'):'تفعيل الإشعارات الفورية'}</button></div>`;
 if(isPastor())html+=pushKeySetupHTML('settings',false);
 return html;
}
function getPushRestKey(){
 try{
  let v=cleanPushKey(localStorage.getItem(PUSH_KEY_STORAGE)||'');
  if(!v){
   for(const k of PUSH_KEY_LEGACY){v=cleanPushKey(localStorage.getItem(k)||'');if(v)break}
   if(v){try{[PUSH_KEY_STORAGE].concat(PUSH_KEY_LEGACY).forEach(k=>localStorage.setItem(k,v))}catch(e){}}
  }
  return v;
 }catch(e){return ''}
}

function setPushRestKey(v){
 v=cleanPushKey(v);
 [PUSH_KEY_STORAGE].concat(PUSH_KEY_LEGACY).forEach(k=>localStorage.setItem(k,v));
 if(cleanPushKey(localStorage.getItem(PUSH_KEY_STORAGE)||'')!==v)throw new Error('لم يثبت حفظ المفتاح على هذا الجهاز.');
 return true;
}
function deletePushRestKey(){
 [PUSH_KEY_STORAGE].concat(PUSH_KEY_LEGACY).forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});
}
function pushKeyFingerprint(){
 const k=cleanPushKey(getPushRestKey());
 return k?('آخره •••'+k.slice(-4)+' · '+k.length+' محرفًا'):'';
}
function pendingPushContextId(){
 return true?(churchCtx?churchCtx.churchId:''):'main';
}
function getPendingPush(){
 try{
  const list=JSON.parse(localStorage.getItem(PUSH_PENDING_STORAGE)||'[]');
  return Array.isArray(list)?list.filter(x=>x&&x.id&&x.text):[];
 }catch(e){return []}
}
function savePendingPush(list){
 try{localStorage.setItem(PUSH_PENDING_STORAGE,JSON.stringify((list||[]).slice(-20)))}catch(e){}
}
function queuePendingPush(item){
 const list=getPendingPush().filter(x=>x.id!==item.id);
 list.push(Object.assign({contextId:pendingPushContextId(),at:nowISO()},item));
 savePendingPush(list);
 return list.length;
}
function removePendingPush(id){savePendingPush(getPendingPush().filter(x=>x.id!==id))}
function pendingPushForHere(){
 return getPendingPush().filter(x=>!x.contextId||x.contextId===pendingPushContextId());
}
let pendingPushRetrying=false;
function trimPushRequests(list){
 const out=(list||[]).slice().sort((a,b)=>new Date(a.at||0)-new Date(b.at||0));
 while(out.length>100){
  const sentIdx=out.findIndex(x=>x.status==='sent');
  out.splice(sentIdx>=0?sentIdx:0,1); // نحذف الأقدم المُرسل أولًا، والمنتظر آخر ما يُحذف
 }
 return out;
}
function pendingSyncedPushCount(){
 return (db.pushRequests||[]).filter(x=>x&&x.status!=='sent').length;
}
function pendingPushCount(){return pendingSyncedPushCount()+pendingPushForHere().length}
async function retryPendingPush(showToast){
 // قائمة الانتظار المحلية القديمة (بناء 7 وما قبله): ما يقابل إشعارًا موجودًا
 // يتحول إلى طلب متزامن يرسله الوسيط الخادمي، والباقي لا يُرسل إلا بمفتاح
 // احتياطي محفوظ أصلًا على هذا الجهاز إن وُجد، ويبقى منتظرًا بلا مطالبة بلصق.
 if(pendingPushRetrying||!isPastor())return {sent:0,kept:pendingPushForHere().length};
 const pending=pendingPushForHere();
 if(!pending.length)return {sent:0,kept:0};
 pendingPushRetrying=true;
 let sent=0,kept=0,lastText='',migrated=false;
 try{
  for(const item of pending){
   const notif=(db.notifications||[]).find(n=>n&&n.id===item.id);
   if(notif){
    queuePushRequest('pastor-notification',{sourceId:notif.id,notificationId:notif.id,text:notif.text});
    removePendingPush(item.id);migrated=true;continue;
   }
   if(pushKeyStatus()!=='ready'){kept++;continue}
   const res=await sendPushNotification(item.target,item.text,item.personCode||null);
   if(res.ok){
    removePendingPush(item.id);sent++;
    lastText='نجح الإرسال الفوري المؤجل '+(item.destLabel||'')+(res.recipients!==null?' (المستلمون: '+res.recipients+')':'')+'.';
   }else if(['no-key','bad-key','network'].includes(res.reason)){
    kept++;
    lastText='ما زال الإرسال الفوري المؤجل متعذرًا: '+(res.detail||res.reason||'');
   }else{
    removePendingPush(item.id);
    lastText='تعذّر الإرسال الفوري المؤجل '+(item.destLabel||'')+': '+(res.detail||res.reason||'')+' الإشعار محفوظ داخل التطبيق.';
   }
  }
  if(migrated){persist();await save();const synced=await processSyncedPushRequests(true);sent+=synced.sent;kept+=synced.kept;
   if(synced.sent)lastText='نجح إرسال '+synced.sent+' إشعار فوري منتظر عبر الوسيط الخادمي ✓';}
 }finally{pendingPushRetrying=false}
 if(kept&&!lastText)lastText='يوجد '+kept+' إشعار فوري قديم منتظر على هذا الجهاز؛ الإرسالات الجديدة تذهب عبر الوسيط الخادمي بلا مفتاح على جهازك.';
 if(lastText)recordPushResult(sent>0&&kept===0,lastText+(kept?' بقي '+kept+' بانتظار إعادة المحاولة.':''));
 if(showToast&&lastText)toast(lastText,sent>0&&kept===0?'ok':'warn');
 return {sent:sent,kept:kept};
}

/* ---------- وسيط الإرسال الخادمي لكل الإشعارات الفورية ----------
   مفتاح OneSignal REST مضبوط مرة واحدة سرًا في Supabase Edge Function
   at-jesus-feet-reply-push، فلا يلصق أي راعٍ مستقبِل مفتاحًا. كل إرسال
   (إشعار الراعي العام/لخدمة/الخاص، ردّ الراعي، التجريبي، ردّ العضو،
   ردّ المناسبة) يُحفظ أولًا طلبًا متزامنًا في قاعدة البيانات، ثم يُطلب من
   الوسيط إرساله بعد تحققه خادميًا من المصدر والنص والمستلمين في القاعدة.
   العميل يحاول الوسيط أولًا دائمًا، والمفتاح المحلي إن وُجد احتياطي فقط
   عند فشل مؤكد من الوسيط، ولا يُطلب لصقه كشرط أبدًا. إن لم يكن الوسيط
   منشورًا أو مهيأ بعد يبقى الطلب منتظرًا ويُعاد تلقائيًا عند المزامنة
   والفتح وعودة الاتصال، مع منع التكرار وعدد مستلمين حقيقي. */
const PUSH_RELAY_FUNCTION='at-jesus-feet-reply-push';
const PUSH_DEVICE_KEY='at-jesus-feet-push-device-id';
const PUSH_RELAY_STATE_KEY='at-jesus-feet-churches-relay-state';
let pushRelayState=null;try{pushRelayState=JSON.parse(localStorage.getItem(PUSH_RELAY_STATE_KEY)||'null')}catch(e){}
function setPushRelayState(state,detail){
 pushRelayState={state:state,detail:detail||'',at:nowISO()};
 try{localStorage.setItem(PUSH_RELAY_STATE_KEY,JSON.stringify(pushRelayState))}catch(e){}
}
function pushDeviceId(){
 try{
  let v=localStorage.getItem(PUSH_DEVICE_KEY);
  if(!v){v=uid();localStorage.setItem(PUSH_DEVICE_KEY,v)}
  return v;
 }catch(e){return 'device'}
}
function pastorPushCodes(){
 const codes=[];
 if(db.pastor&&db.pastor.code)codes.push(String(db.pastor.code));
 (db.members||[]).filter(x=>x.role==='pastor'&&x.code).forEach(x=>codes.push(String(x.code)));
 return [...new Set(codes)];
}
function queuePushRequest(kind,details){
 if(!Array.isArray(db.pushRequests))db.pushRequests=[];
 if(kind==='pastor-test'){
  const pendingTest=db.pushRequests.find(x=>x.kind==='pastor-test'&&x.status!=='sent');
  if(pendingTest)return pendingTest; // لا تتراكم تجريبيات منتظرة تنطلق دفعة واحدة
 }
 const id=kind+'-'+details.sourceId;
 let req=db.pushRequests.find(x=>x.id===id);
 if(req&&req.status==='sent')return req;
 const now=nowISO();
 req=Object.assign(req||{},{id:id,kind:kind,sourceId:details.sourceId,notificationId:details.notificationId||null,
  fromMemberId:details.fromMemberId||null,fromName:details.fromName||'',
  dutyMonth:details.dutyMonth||null,dutyDate:details.dutyDate||null,dutyRole:details.dutyRole||null,
  text:String(details.text||'').slice(0,300),
  at:(req&&req.at)||now,_u:now,status:'pending',claimedBy:null,claimedAt:null,attempts:(req&&req.attempts)||0,
  nextAttemptAt:null,lastError:null,recipients:null,sentVia:null});
 if(!db.pushRequests.some(x=>x.id===id))db.pushRequests.push(req);
 db.pushRequests=trimPushRequests(db.pushRequests);
 return req;
}
function pushAppUrl(){
 try{
  if(typeof currentChurchLink==='function')return currentChurchLink();
 }catch(e){}
 return location.origin+appBasePath();
}
async function relayPushRequest(req){
 if(!req||!ROW_ID)return {ok:false,reason:'no-row',detail:'لا كنيسة مفتوحة بعد.'};
 try{
  const r=await fetch(SB_URL+'/functions/v1/'+PUSH_RELAY_FUNCTION,{method:'POST',headers:sbHeaders(),
   body:JSON.stringify({rowId:ROW_ID,requestId:req.id,appUrl:pushAppUrl()})});
  const data=await r.json().catch(()=>({}));
  if(r.ok&&data.ok){
   setPushRelayState('deployed','');
   return {ok:true,recipients:(typeof data.recipients==='number'?data.recipients:null),duplicate:!!data.duplicate,via:'relay'};
  }
  if(data.reason==='unknown-kind'){
   setPushRelayState('outdated','الوسيط المنشور نسخة قديمة لا تعرف هذا النوع من الإرسال بعد.');
   return {ok:false,reason:'unknown-kind',notDeployed:true,detail:'الوسيط الخادمي المنشور نسخة قديمة لا تعرف هذا النوع من الإرسال بعد؛ يلزم تحديثه مرة واحدة على الخادم.'};
  }
  if(data.reason){
   const notConfigured=data.reason==='relay-not-configured'||data.reason==='relay-key-missing';
   setPushRelayState(notConfigured?'not-configured':'deployed',data.detail||'');
   const noRecip=data.reason==='no-recipients'||/^HTTP 200$/.test(String(data.detail||''));
   return {ok:false,reason:noRecip?'no-recipients':data.reason,notDeployed:notConfigured,detail:noRecip?oneSignalNoRecipientDetail():(data.detail||data.error||('HTTP '+r.status))};
  }
  if(r.status===404){
   setPushRelayState('not-deployed','');
   return {ok:false,reason:'relay-not-deployed',notDeployed:true,detail:'الوسيط الخادمي غير منشور بعد على Supabase (HTTP 404).'};
  }
  setPushRelayState('unreachable','HTTP '+r.status);
  return {ok:false,reason:'http-'+r.status,detail:'ردّ الوسيط الخادمي بـ HTTP '+r.status+'.'};
 }catch(e){
  setPushRelayState('unreachable',(e&&e.message)?e.message:String(e));
  return {ok:false,reason:'network',detail:'تعذّر الوصول إلى الوسيط الخادمي: '+((e&&e.message)?e.message:String(e))};
 }
}
// الاحتياطي بمفتاح الجهاز فقط عند فشل مؤكد أن الوسيط لم يُرسل؛ عند انقطاع
// الشبكة قد يكون الوسيط أرسل وضاع الرد، فلا نكرر بمفتاح الجهاز.
function relayFallbackEligible(res){
 return !!res&&['relay-not-deployed','relay-not-configured','relay-key-missing','unknown-kind','onesignal','no-recipients','db-read','row-not-found','request-not-found'].includes(res.reason);
}
function markPushRequestSent(req,recipients,via){
 const cur=(db.pushRequests||[]).find(x=>x.id===req.id)||req;
 cur.status='sent';cur.sentAt=nowISO();cur._u=cur.sentAt;cur.claimedBy=null;cur.claimedAt=null;
 cur.lastError=null;cur.recipients=(typeof recipients==='number'?recipients:null);cur.sentVia=via||null;
 persist();
 return cur;
}
function notePushRequestFailure(req,detail,reason){
 const cur=(db.pushRequests||[]).find(x=>x.id===req.id)||req;
 cur.status='pending';cur.claimedBy=null;cur.claimedAt=null;
 cur.attempts=(cur.attempts||0)+1;
 const waitMs=reason==='in-progress'?30000:Math.min(3600000,300000*cur.attempts);
 cur.nextAttemptAt=new Date(Date.now()+waitMs).toISOString();
 cur.lastError=detail||reason||'تعذّر الإرسال الفوري.';
 cur._u=nowISO();persist();
 return cur;
}
async function directPushForRequest(req){
 // احتياطي جهاز الراعي فقط، بالنص والهدف من بيانات التطبيق المحلية نفسها
 const notifDest=n=>{
  const person=n.targetPersonId?(db.members||[]).find(x=>x.id===n.targetPersonId):null;
  return {target:n.targetPersonId?'شخص محدد':n.target,personCode:person?person.code:null,missing:!!n.targetPersonId&&!person};
 };
 if(req.kind==='pastor-notification'||req.kind==='pastor-reply'){
  const n=(db.notifications||[]).find(x=>x&&x.id===req.notificationId);
  if(!n)return {ok:false,reason:'no-source',detail:'الإشعار غير موجود على هذا الجهاز بعد.'};
  let text=n.text;
  if(req.kind==='pastor-reply'){
   const reply=(n.replies||[]).find(r=>r&&r.id===req.sourceId);
   if(!reply)return {ok:false,reason:'no-source',detail:'ردّ الراعي غير موجود على هذا الجهاز بعد.'};
   text='ردّ الراعي: '+reply.text;
  }
  const dest=notifDest(n);
  if(dest.missing)return {ok:false,reason:'no-source',detail:'الشخص المستهدَف لم يعد مسجّلًا.'};
  return sendPushNotification(dest.target,text,dest.personCode);
 }
 if(req.kind==='pastor-test'){
  const m=me();
  if(!m)return {ok:false,reason:'no-source',detail:'لا جلسة راعٍ على هذا الجهاز.'};
  return sendPushNotification('شخص محدد','إشعار تجريبي من تطبيق عند قدمي يسوع ✓',m.code);
 }
 // ردّ العضو والمناسبة: إلى الراعي برقم تعريفه داخل كنيسته
 let text=req.text;
 if(req.kind==='member-reply'){
  const n=(db.notifications||[]).find(x=>x&&x.id===req.notificationId);
  const reply=n&&(n.replies||[]).find(r=>r&&r.id===req.sourceId);
  if(reply)text='ردّ '+reply.name+': '+reply.text;
 }
 const codes=pastorPushCodes();
 if(!codes.length)return {ok:false,reason:'no-source',detail:'لا راعٍ مسجّل بعد.'};
 let recipients=0,lastRes=null;
 for(const code of codes){
  lastRes=await sendPushNotification('شخص محدد',text,code);
  if(lastRes.ok)recipients+=(typeof lastRes.recipients==='number'?lastRes.recipients:1);
 }
 if(recipients>0)return {ok:true,recipients:recipients};
 return lastRes||{ok:false,reason:'no-recipients',detail:'لا مستلم فوري للراعي بعد.'};
}
async function attemptPushRequest(req){
 const relay=await relayPushRequest(req);
 if(relay.ok){
  markPushRequestSent(req,relay.recipients,'relay');
  await save();
  return relay;
 }
 if(relayFallbackEligible(relay)&&isPastor()&&pushKeyStatus()==='ready'){
  const direct=await directPushForRequest(req);
  if(direct.ok){
   markPushRequestSent(req,direct.recipients,'device-key');
   await save();
   return {ok:true,recipients:(typeof direct.recipients==='number'?direct.recipients:null),via:'device-key',relayReason:relay.reason};
  }
  if(direct.reason!=='no-source'){
   const detail=(relay.detail||relay.reason)+' والاحتياطي بمفتاح هذا الجهاز فشل أيضًا: '+(direct.detail||direct.reason||'');
   notePushRequestFailure(req,detail,relay.reason);
   await save();
   return {ok:false,reason:direct.reason||relay.reason,detail:detail,pending:true,notDeployed:!!relay.notDeployed};
  }
 }
 notePushRequestFailure(req,relay.detail||relay.reason,relay.reason);
 await save();
 return {ok:false,reason:relay.reason,detail:relay.detail,pending:true,notDeployed:!!relay.notDeployed};
}
function pushRequestDestLabel(req){
 if(req.kind==='pastor-test')return 'التجريبي إليك';
 if(req.kind==='member-reply'||req.kind==='duty-response')return 'إلى الراعي بردّ العضو';
 const n=(db.notifications||[]).find(x=>x&&x.id===req.notificationId);
 if(!n)return req.kind==='pastor-reply'?'بردّ الراعي':'للأعضاء';
 const dest=n.targetPersonId?'للشخص المحدد':n.target==='الكل'?'للكل':'لخدمة «'+n.target+'»';
 return (req.kind==='pastor-reply'?'بردّ الراعي ':'')+dest;
}
async function deliverPushRequest(req,destLabel){
 // الطلب محفوظ ومتزامن قبل الاستدعاء؛ الوسيط يتحقق منه في قاعدة البيانات
 const res=await attemptPushRequest(req);
 const label=destLabel||pushRequestDestLabel(req);
 if(res.ok){
  recordPushResult(true,'نجح الإرسال الفوري '+label+(res.via==='device-key'?' بمفتاح هذا الجهاز الاحتياطي':' عبر الوسيط الخادمي')+(res.recipients!==null&&res.recipients!==undefined?' (المستلمون: '+res.recipients+')':'')+(res.duplicate?' — كان مُرسلًا من قبل فلم يُكرَّر':'')+'.');
 }else{
  recordPushResult(false,'تعذّر الإرسال الفوري '+label+' الآن: '+(res.detail||res.reason||'')+' حُفظ داخل التطبيق، وطلب الإشعار الفوري منتظر وسيُعاد تلقائيًا عند المزامنة أو عودة الاتصال'+(res.notDeployed?' أو بعد نشر الوسيط الخادمي مرة واحدة على الخادم':'')+'. لا حاجة للصق أي مفتاح على جهازك.');
 }
 return res;
}
async function notifyPastorOfMemberAction(req){
 return attemptPushRequest(req);
}
let syncedPushProcessing=false;
async function processSyncedPushRequests(force){
 if(syncedPushProcessing||!me())return {sent:0,kept:0,attempted:0};
 const now=Date.now();
 const due=(db.pushRequests||[]).filter(req=>{
  if(!req||req.status==='sent')return false;
  const pastorKind=req.kind&&req.kind.startsWith('pastor-');
  if(pastorKind&&!isPastor())return false;
  if(!pastorKind&&!isPastor()&&req.fromMemberId!==db.session.id)return false;
  if(!force&&req.nextAttemptAt&&new Date(req.nextAttemptAt).getTime()>now)return false;
  if(req.claimedAt&&now-new Date(req.claimedAt).getTime()<=120000&&req.claimedBy!==pushDeviceId())return false;
  return true;
 });
 if(!due.length)return {sent:0,kept:0,attempted:0};
 syncedPushProcessing=true;
 let sent=0,kept=0,lastText='';
 try{
  for(const req of due){
   const res=await attemptPushRequest(req);
   if(res.ok){
    sent++;
    lastText='نجح الإرسال الفوري المنتظر '+pushRequestDestLabel(req)+(res.recipients!==null&&res.recipients!==undefined?' (المستلمون: '+res.recipients+')':'')+'.';
   }else{
    kept++;
    lastText='ما زال الإرسال الفوري المنتظر '+pushRequestDestLabel(req)+' متعذرًا: '+(res.detail||res.reason||'')+' وسيُعاد تلقائيًا.';
   }
  }
 }finally{syncedPushProcessing=false}
 if(lastText)recordPushResult(sent>0&&kept===0,lastText+(kept?' بقي '+kept+' طلبًا منتظرًا.':''));
 return {sent:sent,kept:kept,attempted:due.length};
}
function pushRelayStatusText(){
 if(!pushRelayState)return 'الوسيط الخادمي: لم يُفحص بعد على هذا الجهاز؛ أول إرسال يفحصه.';
 const when=pushRelayState.at?' (آخر فحص: '+fmtDate(pushRelayState.at)+')':'';
 if(pushRelayState.state==='deployed')return 'الوسيط الخادمي منشور ويعمل ✓ المفتاح مضبوط مرة واحدة على الخادم، ولا حاجة لأي مفتاح على جهازك.'+when;
 if(pushRelayState.state==='not-deployed')return 'الوسيط الخادمي غير منشور بعد على Supabase، فالإشعارات الفورية منتظرة وستُرسل تلقائيًا بعد نشره مرة واحدة على الخادم. لا تلصق مفتاحًا على جهازك.'+when;
 if(pushRelayState.state==='not-configured')return 'الوسيط الخادمي منشور لكن سرّ مفتاح OneSignal غير مضبوط عنده بعد، فالإشعارات الفورية منتظرة وستُرسل تلقائيًا بعد ضبطه مرة واحدة على الخادم.'+when;
 if(pushRelayState.state==='outdated')return 'الوسيط الخادمي المنشور نسخة قديمة لا تعرف كل أنواع الإرسال بعد؛ يلزم تحديثه مرة واحدة على الخادم، والطلبات المنتظرة ستُرسل تلقائيًا بعده.'+when;
 return 'تعذّر فحص الوسيط الخادمي آخر مرة'+(pushRelayState.detail?': '+pushRelayState.detail:'')+' الطلبات المنتظرة تُعاد تلقائيًا.'+when;
}
function pushKeySetupHTML(suffix,compact){
 if(!isPastor())return '';
 const status=pushKeyStatus();
 const pending=pendingPushCount();
 if(compact){
  const warn=pushRelayState&&(pushRelayState.state==='not-deployed'||pushRelayState.state==='not-configured'||pushRelayState.state==='outdated');
  return `<p class="${warn?'err':'note'}">${esc(pushRelayStatusText())}${pending?' يوجد '+pending+' طلب إشعار فوري منتظر وسيُعاد تلقائيًا.':''}</p>`;
 }
 const pendingNote=pending?`<p class="err">يوجد ${pending} طلب إشعار فوري منتظر. يُعاد تلقائيًا عند المزامنة والفتح وعودة الاتصال، أو اضغط «إعادة إرسال المنتظر الآن».</p>`:'';
 return `<div class="card"><h3>الإرسال الفوري والوسيط الخادمي (للراعي)</h3>
 <p class="note">${esc(pushRelayStatusText())}</p>
 ${pendingNote}
 <div class="row"><button class="primary" data-test-push="1" style="width:auto">إرسال إشعار تجريبي لنفسي</button>${pending?'<button class="small" data-retry-pending-push="1">إعادة إرسال المنتظر الآن</button>':''}</div>
 ${lastPushResult?`<p class="${lastPushResult.ok?'sub':'err'}">نتيجة آخر إرسال فوري (${fmtDate(lastPushResult.at)}): ${esc(lastPushResult.text)}</p>`:''}
 <details><summary>مفتاح احتياطي اختياري على هذا الجهاز (غير مطلوب)</summary>
 <p class="note">${status==='ready'?'يوجد مفتاح احتياطي محفوظ على هذا الجهاز ✓ ('+pushKeyFingerprint()+')، ويُستخدم فقط إن تعذّر الوسيط الخادمي تعذرًا مؤكدًا.':status==='invalid'?'المفتاح الاحتياطي المحفوظ على هذا الجهاز غير صالح، ولن يُستخدم؛ الإرسال عبر الوسيط الخادمي لا يتأثر به.':'لا مفتاح احتياطي على هذا الجهاز، وهذا طبيعي: الإرسال كله عبر الوسيط الخادمي. لصق مفتاح هنا اختياري تمامًا وليس شرطًا لأي إرسال.'}
 إن حُفظ، يبقى على هذا الجهاز والمتصفح فقط ولا يُرسل مع بيانات التطبيق المتزامنة.</p>
 <label>مفتاح OneSignal REST API الاحتياطي<input id="pushRestKey-${suffix}" class="pushRestKeyInput" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${status==='ready'?'•••••••• (محفوظ — الصق هنا فقط للاستبدال)':'اختياري — الصق هنا إن أردت احتياطيًا'}"></label>
 <div class="row"><button class="small" data-save-push-key="${suffix}">حفظ المفتاح الاحتياطي على هذا الجهاز</button>${status!=='missing'?'<button class="danger small" data-del-push-key="1">حذف المفتاح الاحتياطي</button>':''}</div>
 </details></div>`;
}
function pastorKeyWarningHTML(){
 if(!isPastor()||!pushRelayState)return '';
 if(!['not-deployed','not-configured','outdated'].includes(pushRelayState.state))return '';
 const pending=pendingPushCount();
 return `<div class="card keyWarning" role="alert"><b>⚠ الوسيط الخادمي للإشعارات الفورية غير جاهز بعد</b>
 <p class="note">${esc(pushRelayStatusText())}
 الإشعارات تُحفظ داخل التطبيق كالمعتاد${pending?'، ويوجد '+pending+' طلب إشعار فوري منتظر سيُرسل تلقائيًا بعد تجهيز الوسيط':''}. لا حاجة للصق أي مفتاح على جهازك.</p>
 <button class="primary" data-go-push-settings>عرض حالة الإشعارات الفورية من الإعدادات</button></div>`;
}
function pushKeyStatus(){
 const key=cleanPushKey(getPushRestKey());
 if(!key)return 'missing';
 if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)||key.length<20)return 'invalid';
 return 'ready';
}
function pushDeniedStepsHTML(){
 return `<br><span class="pushSteps">لتفعيلها: افتح التطبيق في Chrome، اضغط النقاط الثلاث ⋮، ثم «الإعدادات»، ثم «إعدادات الموقع»، ثم «الإشعارات»، واختر هذا الموقع واسمح. وإن كان التطبيق مثبّتًا: إعدادات الهاتف ← التطبيقات ← «عند قدمي يسوع» ← الإشعارات وفعّلها. ثم ارجع واضغط إعادة التفعيل.</span>`;
}
function recordPushResult(ok,text){
 lastPushResult={ok:!!ok,text:text,at:nowISO()};
 try{localStorage.setItem(PUSH_RESULT_STORAGE,JSON.stringify(lastPushResult))}catch(e){}
 return lastPushResult;
}
function cleanPushKey(v){
 return String(v||'').trim().replace(/^["']|["']$/g,'').replace(/^(Key|Basic|Bearer)\s+/i,'').trim();
}
async function sendPushNotification(target,text,personCode){
 const key=cleanPushKey(getPushRestKey());
 if(!key)return {ok:false,reason:'no-key',detail:'لا مفتاح إرسال محفوظ على هذا الجهاز.'};
 if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key))
  return {ok:false,reason:'bad-key',detail:'المحفوظ يشبه معرّف التطبيق (App ID) لا مفتاح REST API. احفظ مفتاح REST API من لوحة OneSignal.'};
 const body={app_id:ONESIGNAL_APP_ID,
  headings:{en:'عند قدمي يسوع',ar:'عند قدمي يسوع'},
  contents:{en:text,ar:text},
  url:currentChurchLink()};
 const churchTag={field:'tag',key:'church_id',relation:'=',value:churchCtx?churchCtx.churchId:''};
 if(personCode){
  body.include_aliases={external_id:[(churchCtx?churchCtx.churchId:'')+':'+String(personCode)]};
  body.target_channel='push';
 }else if(target==='الكل'){
  body.filters=[churchTag]; // عام داخل هذه الكنيسة فقط
 }else{
  body.filters=[churchTag,{operator:'AND'},{field:'tag',key:serviceTag(target),relation:'=',value:'1'}];
 }
 const post=async b=>{
  const r=await fetch('https://api.onesignal.com/notifications?c=push',{method:'POST',
   headers:{'Content-Type':'application/json','Authorization':'Key '+key},body:JSON.stringify(b)});
  const data=await r.json().catch(()=>({}));
  return {r:r,data:data};
 };
 try{
  let {r,data}=await post(body);
  // تطبيقات قديمة اسم شريحتها Subscribed Users؛ نعيد المحاولة بها عند رفض الاسم
  const errStr=JSON.stringify(data.errors||'');
  if(!r.ok&&body.included_segments&&/segment/i.test(errStr)){
   body.included_segments=['Subscribed Users'];
   ({r,data}=await post(body));
  }
  if(r.ok&&data.id&&data.recipients!==0)return {ok:true,recipients:(typeof data.recipients==='number'?data.recipients:null),id:data.id};
  if(r.ok&&!data.id)return {ok:false,reason:'no-recipients',detail:oneSignalNoRecipientDetail()};
  let detail='';
  if(data.errors){
   detail=Array.isArray(data.errors)?data.errors.join('؛ '):JSON.stringify(data.errors);
  }
  if(/not subscribed|no.*subscri|invalid_aliases/i.test(detail))
   detail=oneSignalNoRecipientDetail();
  else if(r.status===401||r.status===403)
   detail='رفضت خدمة الإشعارات المفتاح (HTTP '+r.status+'). تأكد أنه مفتاح REST API لهذا التطبيق. '+detail;
  else if(r.ok&&data.recipients===0)detail='قبلت خدمة الإشعارات الطلب لكن عدد المستلمين صفر: لا مشترك فوري مطابق ومرتبط بعد.';
  else if(!detail)detail='HTTP '+r.status;
  return {ok:false,reason:r.ok?'no-recipients':'api',detail:detail};
 }catch(e){
  return {ok:false,reason:'network',detail:'تعذّر الوصول إلى خدمة الإشعارات من هذا الجهاز: '+((e&&e.message)?e.message:String(e))};
 }
}
function bindPushButtons(){
 ['enablePushBtn','enablePushBtn2'].forEach(id=>{
  const b=document.getElementById(id);
  if(b)b.onclick=()=>guard(id,b,()=>enablePush(b));
 });
 const d=document.getElementById('dismissPushBtn');
 if(d)d.onclick=()=>{try{localStorage.setItem(PUSH_DISMISS_KEY,'1')}catch(e){}render(true)};
 document.querySelectorAll('[data-save-push-key]').forEach(saveKey=>{
  const suffix=saveKey.dataset.savePushKey;
  const input=document.getElementById('pushRestKey-'+suffix);
  if(input)input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();saveKey.click()}});
  saveKey.onclick=()=>guard('savePushKey'+suffix,saveKey,async()=>{
   const v=cleanPushKey(input?input.value:'');
   if(!v){toast('الصق المفتاح أولًا.','err');if(input)input.focus();return}
   if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)){toast('هذا معرّف التطبيق (App ID) لا مفتاح REST API. الصق مفتاح REST API.','err');return}
   if(v.length<20){toast('المفتاح قصير جدًا، يبدو ناقصًا. انسخه كاملًا من لوحة OneSignal.','err');return}
   toast('جارٍ التحقق من المفتاح عند خدمة الإشعارات…');
   let verified=null;
   try{
    const r=await fetch('https://api.onesignal.com/apps/'+ONESIGNAL_APP_ID,{headers:{'Authorization':'Key '+v}});
    if(r.ok)verified=true;
    else if(r.status===401||r.status===403)verified=false;
   }catch(e){verified=null}
   if(verified===false){toast('رفضت خدمة الإشعارات هذا المفتاح، فلم يُحفظ. تأكد أنه مفتاح REST API لهذا التطبيق وانسخه كاملًا.','err');return}
   try{setPushRestKey(v)}catch(e){toast('تعذّر حفظ المفتاح على هذا الجهاز: '+((e&&e.message)?e.message:String(e)),'err');return}
   if(input)input.value='';
   toast(verified?'تحققت الخدمة من المفتاح الاحتياطي وحُفظ على هذا الجهاز فقط ✓':'حُفظ المفتاح الاحتياطي على هذا الجهاز، لكن تعذّر التحقق منه الآن لضعف الاتصال.',verified?'ok':'warn');
   const retry=await retryPendingPush(false);
   const syncedRetry=await processSyncedPushRequests(true);
   if(retry.sent||syncedRetry.sent)toast('أُرسل '+(retry.sent+syncedRetry.sent)+' إشعار فوري كان منتظرًا ✓');
   render(true);
  },'جارٍ التحقق…');
 });
 document.querySelectorAll('[data-del-push-key]').forEach(delKey=>{
  delKey.onclick=()=>{
   if(!confirm('حذف المفتاح الاحتياطي من هذا الجهاز؟ الإرسال عبر الوسيط الخادمي يستمر كالمعتاد، ويتوقف الاحتياطي المحلي فقط.'))return;
   deletePushRestKey();toast('حُذف المفتاح الاحتياطي من هذا الجهاز.');render(true);
  };
 });
 document.querySelectorAll('[data-retry-pending-push]').forEach(btn=>{
  btn.onclick=()=>guard('retryPendingPush',btn,async()=>{
   const legacy=await retryPendingPush(false);
   const synced=await processSyncedPushRequests(true);
   const sent=legacy.sent+synced.sent,kept=pendingPushCount();
   toast(sent?'أُرسل '+sent+' إشعار فوري منتظر ✓'+(kept?' بقي '+kept+' منتظرًا.':''):(kept?'ما زال '+kept+' طلب إشعار فوري منتظرًا؛ '+pushRelayStatusText():'لا طلبات إشعار فوري منتظرة.'),sent&&!kept?'ok':'warn');
   render(true);
  });
 });
 document.querySelectorAll('[data-test-push]').forEach(testPush=>{
  testPush.onclick=()=>guard('testPush',testPush,async()=>{
   const m=me();if(!m)return;
   toast('جارٍ التأكد من ربط إشعارات هذا الجهاز برقم تعريفك ثم إرسال التجريبي…');
   const linked=await ensurePushLinkedHere();
   if(!linked.ok){recordPushResult(false,'تعذّر الإرسال الفوري التجريبي إليك الآن: '+linked.detail);toast(lastPushResult.text,'warn');render(true);return}
   const testReq=queuePushRequest('pastor-test',{sourceId:uid(),text:'إشعار تجريبي من تطبيق عند قدمي يسوع ✓'});
   persist();await save();
   const res=await deliverPushRequest(testReq,'التجريبي إليك');
   toast(lastPushResult.text,res.ok?'ok':'warn');render(true);
  });
 });
}

/* ---------- سجل المؤسس والكنائس عبر الوسيط ----------
   السجل للمؤسس فقط، ومدخلات الكنائس فيه بيانات وصفية بلا رمز راعٍ ولا
   تجزئته (تجزئة الراعي في صف كنيسته وحده). قبل الدخول لا تُقرأ بيانات أي
   كنيسة؛ اسم الكنيسة على رابطها الخاص يأتي من meta وصفية غير حساسة. */
function normalizeRegistry(r){
 const out=(r&&typeof r==='object')?r:{};
 if(!out.founder||typeof out.founder!=='object')out.founder=null;
 if(!Array.isArray(out.churches))out.churches=[];
 out.churches=out.churches.filter(c=>c&&c.id&&c.code).map(c=>Object.assign({country:'',city:'',churchName:'',pastorName:'',churchCode:'',linkSlug:'',active:true,createdAt:null,_u:null},c));
 const usedSlugs=new Set();
 out.churches.forEach(c=>{let slug=normalizeChurchSlug(c.linkSlug||c.churchCode||c.id);if(!validChurchSlug(slug)||usedSlugs.has(slug))slug=normalizeChurchSlug((c.churchCode||c.id)+'-'+c.id);c.linkSlug=slug;usedSlugs.add(slug)});
 if(!Array.isArray(out.deletedChurches))out.deletedChurches=[];
 return out;
}
function buildChurchSeed(meta,pastorCred){
 const data=seed();
 const now=nowISO();
 data.settings=Object.assign({},data.settings,{churchName:meta.churchName||'',country:meta.country||'',city:meta.city||'',churchCode:meta.churchCode||'',churchId:meta.id,_u:now});
 data.pastor={name:meta.pastorName||'',code:meta.code,pinHash:pastorCred.pinHash,pinSalt:pastorCred.pinSalt,joinedAt:null,lastLogin:null,lastSeen:null,presenceAt:null,notifSeenAt:null,_u:now};
 delete data.session;
 return data;
}
async function loadRegistry(cred){
 cred=cred||founderCred;
 if(!cred)return {ok:false,reason:'no-credentials',detail:'جلسة المؤسس غير مفتوحة.'};
 const res=await gateway({action:'registry-read',rowId:REGISTRY_ROW,code:cred.code,pin:cred.pin});
 if(!res.ok)return res;
 registry=normalizeRegistry(res.data);
 founderExists=true;
 // ترحيل الرموز الواضحة القديمة عند التحميل وقبل أي كتابة: مؤسس السجل
 // يُجزَّأ، ورمز راعٍ قديم في السجل يُجزَّأ إلى صف كنيسته (إنشاء لصف غير
 // موجود فقط) ثم يُحذف من السجل نهائيًا فلا يبقى عند المؤسس.
 let migrated=false,pending=false;
 if(registry.founder&&await migratePersonPin(registry.founder))migrated=true;
 for(const c of registry.churches){
  if(c.pin||c.pinHash){
   const pastorCred=c.pin?await makePinCredential(String(c.pin)):{pinHash:c.pinHash,pinSalt:c.pinSalt};
   const created=await gateway({action:'create',rowId:'ajf-church-'+c.id,code:cred.code,pin:cred.pin,data:buildChurchSeed(c,pastorCred)});
   if(created.ok||created.reason==='row-exists'){
    delete c.pin;delete c.pinHash;delete c.pinSalt;migrated=true;
   }else pending=true;
  }
 }
 registryMigrationPending=pending;
 if(migrated&&!pending){
  const saved=await saveRegistry(cred);
  if(!saved)registryMigrationPending=true;
 }
 return {ok:true,data:registry,migrated:migrated,pending:registryMigrationPending};
}
async function saveRegistry(cred){
 cred=cred||founderCred;
 if(!registry||!cred)return false;
 // لا كتابة سجل فيها رمز واضح أو تجزئة رمز راعٍ أبدًا
 if(hasPlainPinClient(registry))return false;
 if(registry.churches.some(c=>c.pinHash||c.pinSalt))return false;
 const res=await gateway({action:'registry-write',rowId:REGISTRY_ROW,code:cred.code,pin:cred.pin,data:registry});
 return res.ok;
}
function setChurchContext(meta){
 linkChurch=meta;linkChurchSlug=churchSlug(meta);linkChurchState='found';
 churchCtx={churchId:meta.id,churchCode:meta.churchCode||'',linkSlug:linkChurchSlug,churchName:meta.churchName,city:meta.city,country:meta.country,pastorName:meta.pastorName};
 try{localStorage.setItem(CTX_KEY,JSON.stringify(churchCtx))}catch(e){}
 try{history.replaceState(null,'',churchLink(meta))}catch(e){}
 applyChurchIdentity(meta);
 ROW_ID='ajf-church-'+meta.id;
}
async function openChurch(meta,cred,role){
 setChurchContext(meta);
 const res=await gateway({action:'read',rowId:ROW_ID,code:cred.code,pin:cred.pin,role:role});
 if(!res.ok){ROW_ID=null;return res}
 const data=res.data;
 const migrated=await migrateDbPins(data); // ترحيل قبل أي كتابة أو حفظ محلي
 db=normalize(data);
 const now=nowISO();
 // هوية الكنيسة الوصفية من سجل المؤسس؛ رمز الراعي لا يُمس ولا يُستبدل من السجل
 db.settings=Object.assign({},db.settings,{churchName:meta.churchName,country:meta.country,city:meta.city,churchCode:meta.churchCode||db.settings.churchCode||'',churchId:meta.id,_u:now});
 let member=null;
 if(role==='pastor'){
  if(db.pastor)db.pastor.name=meta.pastorName;
 }else{
  member=db.members.find(x=>String(x.code)===String(cred.code))||null;
  if(!member){ROW_ID=null;return {ok:false,reason:'bad-credentials',detail:'رقم التعريف أو الرمز غير صحيح في هذه الكنيسة.'}}
 }
 sessionCred={code:String(cred.code),pin:String(cred.pin),role:role};saveSessionCred();
 db.session=role==='pastor'?{type:'pastor'}:{type:'member',id:member.id};
 persist();
 if(migrated)await save(); // إعادة كتابة مجزّأة فورًا حتى لا يبقى رمز واضح على الخادم
 return {ok:true,migrated:migrated,member:member};
}
// دخول محلي عند انقطاع الاتصال فقط: بيانات هذا الجهاز المحفوظة أصلًا، بعد
// التحقق من الرمز مقابل تجزئته المحلية. لا رجوع لقراءة anon أبدًا.
async function tryOfflineLocalLogin(meta,code,pin,role){
 if(!db||!db.settings||String(db.settings.churchId||'')!==String(meta.id))return false;
 let member=null;
 if(role==='pastor'){
  if(!db.pastor||String(db.pastor.code)!==String(code)||!(await verifyPersonPin(db.pastor,pin)))return false;
 }else{
  member=db.members.find(x=>String(x.code)===String(code))||null;
  if(!member||!(await verifyPersonPin(member,pin)))return false;
 }
 setChurchContext(meta);
 sessionCred={code:String(code),pin:String(pin),role:role};saveSessionCred();
 db.session=role==='pastor'?{type:'pastor'}:{type:'member',id:member.id};
 persist();
 return true;
}
function closeChurch(){
 // الخروج أو فشل الدخول لا يحوّل رابط الكنيسة الخاص إلى الرابط العام
 if(!linkChurch&&churchCtx&&churchCtx.churchName)linkChurch={id:churchCtx.churchId,churchCode:churchCtx.churchCode,linkSlug:churchCtx.linkSlug,churchName:churchCtx.churchName,city:churchCtx.city,country:churchCtx.country,pastorName:churchCtx.pastorName,active:true};
 if(linkChurch){linkChurchSlug=churchSlug(linkChurch);linkChurchState='found';applyChurchIdentity(linkChurch)}
 churchCtx=null;ROW_ID=null;sessionCred=null;clearSessionCred();memberPinTransient={};pendingMemberInvite=null;
 try{localStorage.removeItem(CTX_KEY)}catch(e){}
 db=seed();db.session=null;persist();
}
function handleSessionForbidden(){
 // تغيّر الرمز أو أُوقف الحساب: تُغلق الجلسة وتُطلب إعادة الدخول بالرمز الحالي
 sessionCred=null;dirty=false;
 closeChurch();authGate=null;stack=[{screen:'home'}];render();
 toast('انتهت الجلسة: تغيّر رمزك أو أُوقفت الكنيسة. ادخل مجددًا برمزك الحالي.','err');
}
/* ---------- المزامنة والدمج ---------- */
async function pullRemote(){
 if(!ROW_ID||!sessionCred)return {ok:false,data:null,reason:'no-session'};
 const res=await gateway({action:'read',rowId:ROW_ID,code:sessionCred.code,pin:sessionCred.pin,role:sessionCred.role});
 if(!res.ok)return {ok:false,data:null,reason:res.reason,detail:res.detail};
 const migrated=await migrateDbPins(res.data); // قبل الدمج والحفظ المحلي
 return {ok:true,data:normalize(res.data),migrated:migrated};
}
function laterISO(a,b){if(!a)return b||null;if(!b)return a;return new Date(a)>new Date(b)?a:b}
function earlierISO(a,b){if(!a)return b||null;if(!b)return a;return new Date(a)<new Date(b)?a:b}
function mergeTombstones(a,b){
 const map={};
 (a||[]).concat(b||[]).forEach(t=>{if(t&&t.id&&(!map[t.id]||new Date(t.at)>new Date(map[t.id].at)))map[t.id]=t});
 return Object.values(map);
}
function mergeInto(remote){
 // دمج البيانات البعيدة مع المحلية دون فقدان: اتحاد الكيانات، والأحدث (_u) يغلب، والحذف بشواهد.
 if(!remote)return;
 const session=db.session;
 const local=db;
 const out=normalize(remote);
 // الراعي: الأحدث تعديلًا يغلب، والحضور الأحدث يُحفظ
 if(local.pastor&&out.pastor){
  const winner=(new Date(local.pastor._u||0)>new Date(out.pastor._u||0))?local.pastor:out.pastor;
  const presW=(new Date(local.pastor.presenceAt||0)>new Date(out.pastor.presenceAt||0))?local.pastor:out.pastor;
  out.pastor=Object.assign({},winner,{lastSeen:presW.lastSeen,presenceAt:presW.presenceAt||null,lastLogin:laterISO(local.pastor.lastLogin,out.pastor.lastLogin),notifSeenAt:laterISO(local.pastor.notifSeenAt,out.pastor.notifSeenAt)});
 }else if(local.pastor&&!out.pastor){out.pastor=local.pastor}
 // الخدمات: اتحاد بالمعرّف، الأحدث يغلب، والحذف بشواهد
 const svcMap={};
 (out.services||[]).forEach(x=>svcMap[x.id]=x);
 (local.services||[]).forEach(x=>{
  const r=svcMap[x.id];
  if(!r||new Date(x._u||0)>new Date(r._u||0))svcMap[x.id]=x;
 });
 out.deletedServices=mergeTombstones(out.deletedServices,local.deletedServices);
 out.services=Object.values(svcMap).filter(x=>{
  const tomb=out.deletedServices.find(t=>t.id===x.id);
  return !tomb||new Date(x._u||0)>new Date(tomb.at);
 });
 // الإعدادات: الأحدث يغلب
 if(local.settings&&(!out.settings||new Date(local.settings._u||0)>new Date(out.settings._u||0)))out.settings=local.settings;
 // الأعضاء: اتحاد برقم العضو
 const memberMap={};
 out.members.forEach(x=>memberMap[x.id]=x);
 local.members.forEach(x=>{
  const r=memberMap[x.id];
  if(!r){memberMap[x.id]=x;return}
  const winner=(new Date(x._u||0)>new Date(r._u||0))?x:r;
  const presWinner=(new Date(x.presenceAt||0)>new Date(r.presenceAt||0))?x:r;
  memberMap[x.id]=Object.assign({},winner,{
   lastSeen:presWinner.lastSeen,presenceAt:presWinner.presenceAt||null,lastLogin:laterISO(x.lastLogin,r.lastLogin),
   joinedAt:earlierISO(x.joinedAt,r.joinedAt),notifSeenAt:laterISO(x.notifSeenAt,r.notifSeenAt)});
 });
 out.deletedMembers=mergeTombstones(out.deletedMembers,local.deletedMembers);
 out.members=Object.values(memberMap).filter(x=>{
  const tomb=out.deletedMembers.find(t=>t.id===x.id);
  return !tomb||new Date(x._u||0)>new Date(tomb.at);
 });
 // الإشعارات وردودها: اتحاد
 const notifMap={};
 out.notifications.forEach(n=>notifMap[n.id]=n);
 local.notifications.forEach(n=>{
  const r=notifMap[n.id];
  if(!r){notifMap[n.id]=n;return}
  const winner=(new Date(n._u||n.at||0)>new Date(r._u||r.at||0))?n:r;
  const replyMap={};
  (r.replies||[]).concat(n.replies||[]).forEach(rp=>{
   const ex=replyMap[rp.id];
   if(!ex||new Date(rp._u||rp.at||0)>new Date(ex._u||ex.at||0))replyMap[rp.id]=rp;
  });
  winner.replies=Object.values(replyMap).sort((a,b)=>new Date(a.at)-new Date(b.at));
  notifMap[n.id]=winner;
 });
 out.deletedNotifs=mergeTombstones(out.deletedNotifs,local.deletedNotifs);
 out.deletedReplies=mergeTombstones(out.deletedReplies,local.deletedReplies);
 Object.values(notifMap).forEach(n=>{
  n.replies=(n.replies||[]).filter(rp=>{
   const tomb=out.deletedReplies.find(t=>t.id===rp.id);
   return !tomb||new Date(rp._u||rp.at||0)>new Date(tomb.at);
  });
 });
 out.notifications=Object.values(notifMap)
  .filter(n=>{const tomb=out.deletedNotifs.find(t=>t.id===n.id);return !tomb||new Date(n.at||0)>new Date(tomb.at)})
  .sort((a,b)=>new Date(a.at||0)-new Date(b.at||0));
 // طلبات إشعار الراعي بردّ العضو: اتحاد بالمعرّف، والأحدث يغلب، والحذف بشواهد
 const pushReqMap={};
 (out.pushRequests||[]).forEach(x=>pushReqMap[x.id]=x);
 (local.pushRequests||[]).forEach(x=>{
  const r=pushReqMap[x.id];
  if(!r||new Date(x._u||x.at||0)>new Date(r._u||r.at||0))pushReqMap[x.id]=x;
 });
 out.deletedPushRequests=mergeTombstones(out.deletedPushRequests,local.deletedPushRequests);
 out.pushRequests=Object.values(pushReqMap).filter(x=>{
  const tomb=out.deletedPushRequests.find(t=>t.id===x.id);
  return !tomb||new Date(x._u||x.at||0)>new Date(tomb.at);
 });
 out.pushRequests=trimPushRequests(out.pushRequests);
 // صور وجداول: اتحاد بالمعرّف، الأحدث يغلب، والحذف بشواهد
 const galleryMap={};
 (out.gallery||[]).forEach(g=>galleryMap[g.id]=g);
 (local.gallery||[]).forEach(g=>{
  const r=galleryMap[g.id];
  if(!r||new Date(g._u||g.at||0)>new Date(r._u||r.at||0))galleryMap[g.id]=g;
 });
 out.deletedGallery=mergeTombstones(out.deletedGallery,local.deletedGallery);
 out.gallery=Object.values(galleryMap)
  .filter(g=>{const tomb=out.deletedGallery.find(t=>t.id===g.id);return !tomb||new Date(g._u||g.at||0)>new Date(tomb.at)})
  .sort((a,b)=>new Date(b.at||0)-new Date(a.at||0));
 // المناسبات: كل الشهور محفوظة، ولكل أحد الأحدث يغلب والردود تُدمج
 const localSched=local.schedule||{months:{}};
 const months={};
 const allMonths=new Set(Object.keys(out.schedule.months).concat(Object.keys(localSched.months||{})));
 allMonths.forEach(mk=>{
  const rRows={};(out.schedule.months[mk]||[]).forEach(r=>rRows[r.date]=r);
  const lRows={};((localSched.months||{})[mk]||[]).forEach(r=>lRows[r.date]=r);
  months[mk]=sundays(mk).map(date=>{
   const r=rRows[date],l=lRows[date];
   if(!r)return l;if(!l)return r;
   const winner=(new Date(l._u||0)>new Date(r._u||0))?l:r;
   const responses={};
   ROLES.forEach(role=>{
    const cand=[r.responses&&r.responses[role],l.responses&&l.responses[role]]
     .filter(resp=>resp&&resp.memberId===winner.assignments[role]);
    if(cand.length)responses[role]=cand.sort((a,b)=>new Date(b.at)-new Date(a.at))[0];
   });
   return {date:date,assignments:Object.assign({},winner.assignments),responses:responses,_u:laterISO(r._u,l._u)};
  });
 });
 const schedWinner=(new Date(localSched._u||0)>new Date(out.schedule._u||0))?localSched:out.schedule;
 out.schedule={month:schedWinner.month,months:months,_u:laterISO(out.schedule._u,localSched._u)};
 out._rev=Math.max(out._rev||0,local._rev||0);
 out.session=session;
 db=normalize(out);db.session=session;
 persist();
}
let pushPending=false,dirty=false,retryDelay=3000;
async function pushRemote(skipPull,credOverride){
 const cred=credOverride||sessionCred;
 if(!ROW_ID||!cred)return false;
 if(pushPending){dirty=true;return false}
 pushPending=true;
 try{
  if(!skipPull){
   const pulled=await pullRemote();
   if(!pulled.ok){
    if(pulled.reason==='bad-credentials'||pulled.reason==='church-inactive'||pulled.reason==='founder-isolated'){pushPending=false;handleSessionForbidden();return false}
    throw new Error('pull failed');
   }
   if(pulled.data)mergeInto(pulled.data);
  }
  await migrateDbPins(db); // لا كتابة فيها رمز واضح أبدًا
  const data=stripPlainPins(JSON.parse(JSON.stringify(db)));delete data.session;
  const res=await gateway({action:'write',rowId:ROW_ID,code:cred.code,pin:cred.pin,role:cred.role,data:data});
  if(!res.ok){
   if(res.reason==='bad-credentials'||res.reason==='church-inactive'||res.reason==='founder-isolated'){pushPending=false;handleSessionForbidden();return false}
   throw new Error('push '+(res.reason||res.status));
  }
  dirty=false;retryDelay=3000;persist();return true;
 }catch(e){dirty=true;return false}
 finally{
  pushPending=false;
  if(dirty&&sessionCred){const d=retryDelay;retryDelay=Math.min(retryDelay*2,30000);setTimeout(()=>{if(dirty&&sessionCred)pushRemote()},d)}
 }
}
function save(skipPull,credOverride){db._rev=(db._rev||0)+1;dirty=true;persist();return pushRemote(skipPull,credOverride)}
async function syncFromRemote(){
 if(!ROW_ID||!sessionCred||pushPending)return {ok:false};
 const pulled=await pullRemote();
 if(!pulled.ok){
  if(pulled.reason==='bad-credentials'||pulled.reason==='church-inactive'||pulled.reason==='founder-isolated')handleSessionForbidden();
  return pulled;
 }
 if(pulled.data)mergeInto(pulled.data);
 if(pulled.migrated)dirty=true; // إعادة كتابة مجزّأة لحذف الرمز الواضح من الخادم
 if(dirty&&!pushPending)pushRemote();
 // لا نعيد الرسم أثناء فتح قائمة منسدلة حتى لا تنغلق بوجه المستخدم
 const ae=document.activeElement;
 const fileEl=document.getElementById('galleryFile');
 const fileChosen=!!(fileEl&&fileEl.files&&fileEl.files.length);
 if(!(ae&&ae.tagName==='SELECT')&&!fileChosen)render(true);
 processSyncedPushRequests().then(r=>{if(r&&r.sent)render(true)});
 return pulled;
}
/* ---------- واجهة مساعدة ---------- */
function hideToast(){const t=document.getElementById('toast');if(t){clearTimeout(t._h);t.className='toast'}}
function toast(text,type){
 let t=document.getElementById('toast');
 if(!t){t=document.createElement('div');t.id='toast';t.setAttribute('role','status');t.setAttribute('aria-live','polite');document.body.appendChild(t)}
 t.textContent=text;t.className='toast show '+(type||'ok');
 clearTimeout(t._h);t._h=setTimeout(()=>{t.className='toast'},3500);
}
function setBusy(btn,busy,label){
 if(!btn)return;
 if(busy){if(!btn.dataset.label)btn.dataset.label=btn.textContent;btn.disabled=true;btn.textContent=label||'جارٍ الحفظ…'}
 else{btn.disabled=false;if(btn.dataset.label){btn.textContent=btn.dataset.label;delete btn.dataset.label}}
}
async function saveAndReport(btn,okText){
 setBusy(btn,true);
 const ok=await save();
 setBusy(btn,false);
 toast(ok?okText:'حُفظ على الجهاز، وستتم المزامنة عند عودة الاتصال.',ok?'ok':'warn');
 return ok;
}
async function guard(key,btn,fn){
 if(busyActions.has(key))return;
 busyActions.add(key);setBusy(btn,true);
 try{await fn()}finally{busyActions.delete(key);setBusy(btn,false)}
}
function me(){
 if(!db.session||!sessionCred)return null;
 if(db.session.type==='pastor'){
  if(sessionCred.role!=='pastor'||!db.pastor||String(db.pastor.code)!==String(sessionCred.code))return null;
  return db.pastor;
 }
 const m=db.members.find(x=>x.id===db.session.id);
 if(!m||sessionCred.role!=='member'||String(m.code)!==String(sessionCred.code))return null;
 return m;
}
function isPastor(){return !!(db.session&&db.session.type==='pastor'&&me())}
// خصوصية الخدمات: الراعي يرى الكل، والعضو يرى شركاءه فقط في الخدمات التي يخدم فيها
function canSeeService(name){
 if(isPastor())return true;
 const m=me();return !!(m&&m.services.includes(name));
}
function roleServiceName(role){
 const map=(db.settings&&db.settings.roleServices)||{};
 return map[role]||ROLE_SERVICE[role]||role;
}
function visibleServiceMembers(name){
 return canSeeService(name)?db.members.filter(x=>x.services.includes(name)):[];
}
function nav(screen,params){hideToast();stack.push(Object.assign({screen:screen},params||{}));render()}
function back(){hideToast();if(stack.length>1)stack.pop();render()}
function goTab(screen){
 hideToast();
 stack=[{screen:screen}];
 syncFromRemote(); // أحدث بيانات عند فتح كل قسم، لا انتظار الدورة
 if(screen==='notifications')markNotifsSeen();
 render();
}
function fmtDate(iso){
 if(!iso)return '—';
 const d=new Date(iso);if(isNaN(d))return '—';
 try{return d.toLocaleString('ar',{dateStyle:'medium',timeStyle:'short'})}catch(e){return iso}
}
function isOnline(x){
 const t=x&&(x.lastSeen||x.lastLogin);if(!t)return false;
 const diff=Date.now()-new Date(t).getTime();
 return diff<60000&&diff>-60000;
}
function agoText(iso){
 if(!iso)return 'لم يظهر بعد';
 const sec=Math.max(0,Math.floor((Date.now()-new Date(iso).getTime())/1000));
 if(sec<60)return 'الآن';
 const min=Math.floor(sec/60);
 if(min<60)return 'منذ '+(min===1?'دقيقة':min===2?'دقيقتين':min<=10?min+' دقائق':min+' دقيقة');
 const hr=Math.floor(min/60);
 if(hr<24)return 'منذ '+(hr===1?'ساعة':hr===2?'ساعتين':hr<=10?hr+' ساعات':hr+' ساعة');
 const day=Math.floor(hr/24);
 return 'منذ '+(day===1?'يوم':day===2?'يومين':day<=10?day+' أيام':day+' يومًا');
}
function membersCountText(n){
 if(n===0)return 'لا أعضاء';
 if(n===1)return 'عضو واحد';
 if(n===2)return 'عضوان';
 if(n<=10)return n+' أعضاء';
 return n+' عضوًا';
}
function presenceHTML(x){
 if(isOnline(x))return '<span class="presence online"><span class="dot"></span>متصل الآن</span>';
 const t=x.lastSeen||x.lastLogin;
 return '<span class="presence offline"><span class="dot"></span>'+(t?'آخر ظهور '+agoText(t):'لم يدخل بعد')+'</span>';
}
function onlineCount(){return db.members.filter(isOnline).length}
function logoHTML(size,cls){return `<img class="churchLogo ${cls||''}" src="icons/icon-512.png" width="${size}" height="${size}" alt="صليب">`}
function monthRows(month){
 if(!db.schedule.months[month])db.schedule.months[month]=sundays(month).map(date=>({date:date,assignments:Object.fromEntries(ROLES.map(r=>[r,''])),responses:{},_u:null}));
 return db.schedule.months[month];
}
function shownMonth(){return validMonth(viewMonth)?viewMonth:db.schedule.month}
function dateLabel(iso){
 const[y,m,d]=iso.split('-').map(Number);
 return 'الأحد '+d+' '+MONTHS_AR[m-1]+' '+y;
}
function monthLabel(month){const[y,m]=month.split('-').map(Number);return MONTHS_AR[m-1]+' '+y}
function memberName(id){const m=db.members.find(x=>x.id===id);return m?m.name:''}
function myNotifications(){
 const m=me();if(!m)return[];
 if(isPastor())return db.notifications;
 return db.notifications.filter(n=>n.targetPersonId? n.targetPersonId===db.session.id : (n.target==='الكل'||m.services.includes(n.target)));
}
function unseenCount(){
 const m=me();if(!m)return 0;
 const seen=m.notifSeenAt?new Date(m.notifSeenAt).getTime():0;
 if(isPastor()){
  return db.notifications.reduce((sum,n)=>sum+(n.replies||[]).filter(r=>r.memberId!=='pastor'&&new Date(r.at).getTime()>seen).length,0);
 }
 return myNotifications().filter(n=>new Date(n.at).getTime()>seen).length;
}
function markNotifsSeen(){
 const m=me();if(!m)return;
 m.notifSeenAt=nowISO();persist();
 // حفظ هادئ دون رسائل؛ الدمج قبل الدفع يحمي من فقدان تعديلات الغير
 save();
}
function dutyResponsesOf(memberId){
 const out=[];if(!memberId)return out;
 Object.keys(db.schedule.months).sort().forEach(mk=>{
  (db.schedule.months[mk]||[]).forEach(r=>{
   ROLES.forEach(role=>{
    if(r.assignments[role]===memberId)out.push({date:r.date,role:role,resp:r.responses?r.responses[role]:null});
   });
  });
 });
 return out;
}
function respBadge(resp){
 if(!resp)return '<span class="badge gray">لم يرد بعد</span>';
 if(resp.status==='confirmed')return '<span class="badge green">أكّد الحضور ✓</span>';
 return '<span class="badge red">اعتذر'+(resp.reason?' — '+esc(resp.reason):'')+'</span>';
}
/* ---------- الرسم ---------- */
function captureInputs(){
 const vals={};
 document.querySelectorAll('#app input[id],#app select[id],#app textarea[id]').forEach(el=>{if(el.type!=='file'&&el.type!=='password')vals[el.id]=el.value});
 document.querySelectorAll('#app input.mSvc').forEach(el=>{vals['svc:'+el.value]=el.checked});
 document.querySelectorAll('#app input[type=radio][name]:checked').forEach(el=>{vals['radio:'+el.name]=el.value});
 if(vals.pCode&&!vals.loginCode)vals.loginCode=vals.pCode;
 const ae=document.activeElement;
 const focus=(ae&&ae.id&&document.getElementById('app').contains(ae))
  ?{id:ae.id,start:typeof ae.selectionStart==='number'?ae.selectionStart:null,end:typeof ae.selectionEnd==='number'?ae.selectionEnd:null}:null;
 return {vals:vals,focus:focus};
}
function restoreInputs(saved){
 if(!saved)return;
 const vals=saved.vals;
 document.querySelectorAll('#app input[id],#app select[id],#app textarea[id]').forEach(el=>{
  if(el.type!=='file'&&el.type!=='password'&&vals[el.id]!==undefined&&vals[el.id]!==''){try{el.value=vals[el.id]}catch(e){}}
 });
 document.querySelectorAll('#app input.mSvc').forEach(el=>{if(vals['svc:'+el.value]!==undefined)el.checked=vals['svc:'+el.value]});
 document.querySelectorAll('#app input[type=radio][name]').forEach(el=>{if(vals['radio:'+el.name]!==undefined)el.checked=el.value===vals['radio:'+el.name]});
 if(saved.focus){
  const el=document.getElementById(saved.focus.id);
  if(el&&document.activeElement!==el){
   el.focus({preventScroll:true});
   if(saved.focus.start!==null&&el.setSelectionRange){try{el.setSelectionRange(saved.focus.start,saved.focus.end)}catch(e){}}
  }
 }
}
function render(preserve){
 const savedInputs=preserve?captureInputs():null;
 const app=document.getElementById('app');const top=document.getElementById('topbar');const navEl=document.getElementById('bottomnav');
 const m=me();
 if(founderSession&&founderCred&&!m){
  top.innerHTML=`<div class="brand">${logoHTML(76,'headerLogo')}<div><div class="title">عند قدمي يسوع</div><div class="sub">المؤسس: الأخ ${FOUNDER_NAME}</div><div class="versionStamp">${versionStamp()}</div></div></div>`;
  navEl.innerHTML='';
  app.innerHTML=appUpdatePanelHTML()+founderHTML()+versionFooterHTML();
  bindFounder();bindAppUpdate();restoreInputs(savedInputs);return;
 }
 if(!m){
  if(db.session){db.session=null;persist()}
  top.innerHTML='';navEl.innerHTML='';
  app.innerHTML=(!authGate?gateHTML():authGate==='founder'?(founderExists===false?setupHTML():loginHTML('founder')):loginHTML(authGate))+appUpdatePanelHTML()+versionFooterHTML();
  bindAuth();bindAppUpdate();restoreInputs(savedInputs);return;
 }
 const cur=stack[stack.length-1];
 top.innerHTML=`<div class="brand">${logoHTML(76,'headerLogo')}<div><div class="title">عند قدمي يسوع</div><div class="sub">${esc(churchName())}${churchPlace()?' — '+esc(churchPlace()):''}</div><div class="versionStamp">${versionStamp()}</div></div></div><div class="who"><div>${esc(m.name)}</div><span class="badge">${isPastor()?'الراعي':'عضو'}</span></div>`;
 const tabs=[['home','الخدمات'],['schedule','المناسبات'],['notifications','الإشعارات'],['gallery','صور وجداول']];
 if(isPastor())tabs.push(['members','الأعضاء'],['joined','المنضمون'],['contact','تواصل معنا']);
 tabs.push(['settings','الإعدادات']);
 const unseen=unseenCount();
 navEl.innerHTML=tabs.map(t=>`<button class="tab ${cur.screen===t[0]||(t[0]==='home'&&cur.screen==='service')||(t[0]==='members'&&cur.screen==='memberForm')?'active':''}" data-tab="${t[0]}">${t[1]}${t[0]==='notifications'&&unseen?' <span class="tabBadge">'+unseen+'</span>':''}</button>`).join('');
 navEl.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>goTab(b.dataset.tab));
 let html='';
 if(cur.screen==='home')html=homeHTML();
 else if(cur.screen==='service')html=serviceHTML(cur.name);
 else if(cur.screen==='schedule')html=scheduleHTML();
 else if(cur.screen==='notifications')html=notificationsHTML();
 else if(cur.screen==='gallery')html=galleryHTML();
 else if(cur.screen==='members')html=isPastor()?membersHTML():homeHTML();
 else if(cur.screen==='memberForm')html=isPastor()?memberFormHTML(cur.id):homeHTML();
 else if(cur.screen==='joined')html=isPastor()?joinedHTML():homeHTML();
 else if(cur.screen==='contact')html=isPastor()?contactHTML():homeHTML();
 else if(cur.screen==='settings')html=settingsHTML();
 else html=homeHTML();
 app.innerHTML=pushBannerHTML()+html+versionFooterHTML();bind(cur);bindPushButtons();bindAppUpdate();restoreInputs(savedInputs);
}
function backBtn(){return stack.length>1?`<button class="back" id="backBtn">→ رجوع</button>`:''}
/* بيان حماية ظاهر للرعاة والمستخدمين في بوابة الدخول وشاشاته، بصياغة صادقة بلا مبالغة */
function securityStatementHTML(){return '<div class="card securityStatement" role="note"><b>🔒 محمي بموجب شفرة ورموز</b><p class="note">الدخول برقم تعريف ورمز شخصي لكل مستخدم، والرموز محفوظة مجزّأة لا نصًا واضحًا، وبيانات كل كنيسة منفصلة عن غيرها ومغلقة حتى على المؤسس بعد تسليمها، ولا تُقرأ ولا تُكتب إلا بعد التحقق عبر وسيط الحماية. حافظ على رمزك ولا تشاركه مع أحد.</p></div>'}
function authHeaderHTML(){return `${logoHTML(170,'authLogo')}<h1>عند قدمي يسوع</h1><p class="sub">${esc(churchName())}${churchPlace()?' — '+esc(churchPlace()):''}</p><p class="versionStamp authVersion">${versionStamp()}</p><p class="note">طلب التطبيق يتم من الأخ صموئيل سمعان</p>${securityStatementHTML()}`}
function gateHTML(){
 if(linkChurchSlug&&linkChurchState==='loading')return `<div class="auth">${authHeaderHTML()}<h2>جارٍ فتح رابط الكنيسة…</h2><p class="note">لحظة حتى تظهر كنيستك.</p>${themeHTML()}</div>`;
 if(linkChurchSlug&&linkChurchState==='error')return `<div class="auth">${authHeaderHTML()}<h2>تعذّر فتح رابط الكنيسة</h2><p class="err">لا يوجد اتصال الآن للتحقق من رابط كنيستك. تحقق من الاتصال وحاول مجددًا.</p><button class="primary" id="retryChurchLinkBtn">إعادة المحاولة</button>${themeHTML()}</div>`;
 if(linkChurchSlug&&linkChurchState==='invalid')return `<div class="auth">${authHeaderHTML()}<h2>رابط الكنيسة غير صحيح</h2><p class="err">هذا الرابط الخاص لا يعود لكنيسة مفعّلة. تأكد منه من راعي كنيستك، أو اطلب التطبيق من الأخ صموئيل سمعان.</p>${themeHTML()}</div>`;
 const specific=!!linkChurch;
 return `<div class="auth">${authHeaderHTML()}<h2>${specific?'تنظيم خدمة '+esc(linkChurch.churchName):'تنظيم خدمة الكنيسة'}</h2>
<p class="note">${specific?'هذا الرابط خاص بـ'+esc(linkChurch.churchName)+' فقط. اختر نوع الدخول:':'اختر نوع الدخول:'}</p>
<div class="gateOptions">
<button class="gateOption gatePastor" id="gatePastorBtn"><span class="gateTitle">دخول الراعي</span><span class="gateSub">باسم الراعي ورقم تعريفه ورمزه كما حددها الأخ صموئيل سمعان لهذه الكنيسة</span></button>
<button class="gateOption gateMember" id="gateMemberBtn"><span class="gateTitle">دخول العضو</span><span class="gateSub">برقم تعريفك ورمزك من راعي كنيستك</span></button>
${specific?'':'<button class="gateOption" id="gateFounderBtn"><span class="gateTitle">دخول المؤسس</span><span class="gateSub">الأخ صموئيل سمعان فقط</span></button>'}
</div>${themeHTML()}</div>`}
function contactHTML(){return `<h2>تواصل معنا</h2><div class="card">
<p>لطلب التطبيق لكنيسة أخرى، أو لأي استفسار، تواصل مع الأخ <b>صموئيل سمعان</b>، مؤسس التطبيق.</p>
<p class="contactPhone" dir="ltr">${FOUNDER_PHONE}</p>
<div class="row"><a class="primary contactBtn" href="tel:${FOUNDER_PHONE}">اتصال</a><a class="primary contactBtn" href="https://wa.me/${FOUNDER_PHONE.replace('+','')}" target="_blank" rel="noopener">واتساب</a></div>
<p class="note">هذا القسم يظهر للرعاة فقط.</p></div>`}
function backupHTML(prefix){
 const isFounderScreen=prefix==='f';
 const state=restoreState&&restoreState.prefix===prefix?restoreState:null;
 const report=restoreReport&&restoreReport.prefix===prefix?restoreReport:null;
 return `<div class="card backupCard"><h3>نسخة احتياطية كاملة</h3>
 <p class="note">ملف النسخة الاحتياطية مع كلمة سرّه مفتاح طوارئ كامل لبيانات التطبيق كلها، فاحفظهما منفصلين وبعيدًا عن بعضهما. هذا استثناء مقصود للطوارئ عن عزل المؤسس اليومي عن بيانات الكنائس؛ لا يُستعمل إلا عند تسجيل الخروج أو وجود ثغرة.</p>
 ${isFounderScreen?`<label>كلمة سر ملف النسخة الاحتياطية (8 خانات على الأقل، لا تُحفظ)<input id="fBackupPass" type="password" maxlength="100" autocomplete="new-password"></label>
 <label>تأكيد كلمة سر الملف<input id="fBackupPass2" type="password" maxlength="100" autocomplete="new-password"></label>
 <p class="err" id="fBackupErr" role="alert"></p>
 <button class="primary" id="backupExportBtn">تنزيل نسخة احتياطية كاملة مشفّرة</button>
 <p class="note">يضم الملف سجل المؤسس وبيانات الكنائس كاملة مع التاريخ وبصمة «${versionStamp()}»، ويُشفَّر على جهازك فقط AES-GCM بمفتاح PBKDF2 من كلمة السر التي تختارها الآن.</p>`:''}
 <h3>استعادة من ملف</h3>
 ${isFounderScreen?'':`<label>رقم تعريف المؤسس<input id="aRestoreCode" inputmode="numeric" maxlength="20" autocomplete="username"></label>
 <label>رمز المؤسس<input id="aRestorePin" type="password" maxlength="30" autocomplete="current-password"></label>`}
 <label>ملف النسخة الاحتياطية<input id="${prefix}RestoreFile" type="file" accept=".json,application/json"></label>
 <label>كلمة سر الملف<input id="${prefix}RestorePass" type="password" maxlength="100" autocomplete="current-password"></label>
 <p class="err" id="${prefix}RestoreErr" role="alert"></p>
 <button class="primary" id="${prefix}RestoreCheckBtn">فحص الملف وفك تشفيره</button>
 ${state?`<div class="restoreSummary"><b>ملخص النسخة الاحتياطية</b>
 <div class="sub">تاريخ النسخة: ${fmtDate(state.summary.exportedAt)} · البصمة: ${esc(state.summary.stamp||versionStamp())}</div>
 <div class="sub">الكنائس: ${state.summary.churchCount}${state.summary.churchNames.length?' — '+state.summary.churchNames.map(esc).join('، '):''}</div>
 <p class="err">الاستعادة تكتب فوق بيانات التطبيق الحالية صفًا صفًا. لا تنفّذها إلا إن كنت متأكدًا.</p>
 <div class="row"><button class="danger" id="${prefix}RestoreConfirmBtn">تأكيد صريح: تنفيذ الاستعادة الآن</button>
 <button class="small" id="${prefix}RestoreCancelBtn">إلغاء بلا أي تغيير</button></div></div>`:''}
 ${report?`<div class="restoreReport"><b>تقرير الاستعادة</b>${report.lines.map(l=>`<div class="sub">${esc(l)}</div>`).join('')}</div>`:''}
 </div>`;
}
async function readBackupFile(file){
 if(file.text)return file.text();
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result||''));
  reader.onerror=()=>reject(new Error('تعذّرت قراءة الملف.'));
  reader.readAsText(file);
 });
}
function bindBackup(prefix){
 const exportBtn=document.getElementById('backupExportBtn');
 if(exportBtn)exportBtn.onclick=()=>guard('backupExport',exportBtn,async()=>{
  const pass=document.getElementById('fBackupPass').value;
  const pass2=document.getElementById('fBackupPass2').value;
  const err=document.getElementById('fBackupErr');
  if(pass.length<8){err.textContent='كلمة سر الملف قصيرة، اختر 8 خانات على الأقل.';return}
  if(pass!==pass2){err.textContent='كلمة سر الملف وتأكيدها غير متطابقتين.';return}
  if(!founderCred){err.textContent='جلسة المؤسس غير مفتوحة.';return}
  const res=await gateway({action:'backup-export',code:founderCred.code,pin:founderCred.pin});
  if(!res.ok){err.textContent=res.detail||'تعذّر جلب بيانات النسخة الاحتياطية.';return}
  const payload={kind:'at-jesus-feet-churches-backup-data',version:1,appVersion:APP_VERSION,
   stamp:versionStamp(),exportedAt:nowISO(),registry:res.registry,churches:res.churches};
  const envelope=await encryptBackupPayload(payload,pass);
  const blob=new Blob([JSON.stringify(envelope)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download='at-jesus-feet-churches-backup-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
  document.getElementById('fBackupPass').value='';document.getElementById('fBackupPass2').value='';
  toast('نُزّلت النسخة الاحتياطية الكاملة المشفّرة. احفظ الملف وكلمة سرّه منفصلين وبعيدًا عن بعضهما.');
 });
 const checkBtn=document.getElementById(prefix+'RestoreCheckBtn');
 if(checkBtn)checkBtn.onclick=()=>guard('restoreCheck'+prefix,checkBtn,async()=>{
  const err=document.getElementById(prefix+'RestoreErr');
  const fileEl=document.getElementById(prefix+'RestoreFile');
  const file=fileEl&&fileEl.files&&fileEl.files[0];
  const pass=document.getElementById(prefix+'RestorePass').value;
  let cred=founderCred;
  if(prefix!=='f'){
   const code=document.getElementById('aRestoreCode').value.trim();
   const pin=document.getElementById('aRestorePin').value.trim();
   if(!code||!pin){err.textContent='أدخل رقم تعريف المؤسس ورمزه للاستعادة الطارئة.';return}
   cred={code:code,pin:pin};
  }
  if(!file){err.textContent='اختر ملف النسخة الاحتياطية أولًا.';return}
  if(!pass){err.textContent='أدخل كلمة سر الملف.';return}
  let payload;
  try{
   const envelope=JSON.parse(await readBackupFile(file));
   payload=await decryptBackupEnvelope(envelope,pass);
  }catch(e){
   restoreState=null;
   err.textContent=(e&&e.message)?e.message:'كلمة سر الملف غير صحيحة أو الملف تالف؛ لم يتغير أي شيء.';
   return;
  }
  // ترحيل أي رموز واضحة في نسخة قديمة قبل أي كتابة، وحذفها من السجل
  await migratePersonPin(payload.registry.founder);
  for(const c of payload.registry.churches){
   if(c.pin||c.pinHash){
    const row=payload.churches.find(r=>r.churchId===c.id);
    if(row&&!row.data&&c.pin){
     row.data=buildChurchSeed(c,await makePinCredential(String(c.pin)));
    }
    delete c.pin;delete c.pinHash;delete c.pinSalt;
   }
  }
  for(const row of payload.churches){if(row.data)await migrateDbPins(row.data)}
  restoreState={prefix:prefix,payload:payload,cred:cred,summary:{
   exportedAt:payload.exportedAt||null,stamp:payload.stamp||'',
   churchCount:payload.registry.churches.length,
   churchNames:payload.registry.churches.map(c=>c.churchName||'')}};
  restoreReport=null;
  render(true);
  toast('فُك تشفير الملف بنجاح. راجع الملخص ثم أكّد صراحة إن أردت الاستعادة.');
 });
 const cancelBtn=document.getElementById(prefix+'RestoreCancelBtn');
 if(cancelBtn)cancelBtn.onclick=()=>{restoreState=null;render(true);toast('أُلغيت الاستعادة بلا أي تغيير.')};
 const confirmBtn=document.getElementById(prefix+'RestoreConfirmBtn');
 if(confirmBtn)confirmBtn.onclick=()=>guard('restoreConfirm'+prefix,confirmBtn,async()=>{
  if(!restoreState||restoreState.prefix!==prefix)return;
  const state=restoreState;
  if(!confirm('تأكيد صريح: استعادة النسخة الاحتياطية بتاريخ '+fmtDate(state.summary.exportedAt)+' وكتابتها فوق بيانات التطبيق الحالية صفًا صفًا؟'))return;
  const lines=[];
  const regRes=await gateway({action:'restore',rowId:REGISTRY_ROW,code:state.cred.code,pin:state.cred.pin,data:state.payload.registry});
  lines.push(regRes.ok?'✓ سجل المؤسس: استُعيد.':'✗ سجل المؤسس: فشل — '+(regRes.detail||regRes.reason));
  if(regRes.ok){
   for(const row of state.payload.churches){
    const entry=state.payload.registry.churches.find(c=>c.id===row.churchId);
    const label='كنيسة «'+(entry?entry.churchName:row.churchId)+'»';
    if(!row.data){lines.push('— '+label+': لا بيانات صف في النسخة، تُركت كما هي.');continue}
    const res=await gateway({action:'restore',rowId:row.rowId,code:state.cred.code,pin:state.cred.pin,data:row.data});
    lines.push(res.ok?'✓ '+label+': استُعيدت.':'✗ '+label+': فشلت — '+(res.detail||res.reason));
   }
  }else{
   lines.push('توقفت الاستعادة: لا تُكتب صفوف الكنائس قبل نجاح سجل المؤسس.');
  }
  restoreState=null;
  restoreReport={prefix:prefix,lines:lines};
  if(regRes.ok&&founderSession&&founderCred){
   const loaded=await loadRegistry(founderCred);
   if(!loaded.ok){
    // رمز المؤسس في النسخة المستعادة مختلف عن الحالي: خروج وطلب دخول به
    founderSession=false;founderCred=null;registry=null;authGate='founder';
    restoreReport={prefix:'a',lines:lines.concat(['سجّل دخول المؤسس الآن برمزه كما كان وقت النسخة الاحتياطية.'])};
    render();toast('تمت الاستعادة. ادخل برمز المؤسس كما كان وقت النسخة الاحتياطية.','warn');return;
   }
  }
  render(true);
  toast(regRes.ok?'انتهت الاستعادة، راجع تقرير كل صف.':'فشلت الاستعادة، راجع التقرير.',regRes.ok?'ok':'err');
 });
}
function founderHTML(){
 const churches=registry?registry.churches:[];
 return `<h2>كنائس التطبيق (${churches.length})</h2>
 <div class="card isolationNotice"><b>بيانات كل كنيسة مغلقة عليك بعد تسليمها لراعيها.</b>
 <p class="note">أنت تنشئ الكنيسة وتعدّل بياناتها الوصفية وتوقفها أو تحذفها فقط؛ لا زر فتح أو دخول إلى بيانات كنيسة، ولا عرض لرمز راعٍ، ولا دخول كراعٍ، ولا إعادة ضبط لرمز راعٍ بعد التسليم — الراعي يغيّر رمزه بنفسه من داخل كنيسته. رمز الراعي الذي تحدده عند إنشاء الكنيسة يظهر مرة واحدة فقط في رسالة دعوته، ثم لا يظهر لك بعدها أبدًا.</p>
 ${registryMigrationPending?'<p class="err">ترحيل حماية رموز قديمة لم يكتمل بعد لتعذر الوصول إلى الوسيط؛ سيُعاد تلقائيًا عند تحميل السجل مجددًا، ولا تُكتب بيانات برموز واضحة.</p>':''}</div>
 <p class="note">رمزك الخاص بك وحدك لا يُعطى لأي راعٍ. خيار «مشاركة التطبيق» يظهر عندك وحدك؛ وحين تختاره تحدد البلد والمدينة واسم الكنيسة واسم الراعي وتعطيه رقم تعريف ورمزًا شخصيًا مربوطًا به وبكنيسته ورابطها الخاص، فلا يعمل لغيره ولا لكنيسة أخرى.</p>
 ${pendingPastorInvite?`<div class="card gold-bg"><h3>رسالة دعوة الراعي — تظهر مرة واحدة فقط</h3>
 <p class="note">انسخها الآن وأرسلها إلى الراعي؛ فيها رمزه الذي لن يظهر لك بعد إغلاقها أبدًا.</p>
 <textarea id="pendingInviteText" rows="12" readonly>${esc(pendingPastorInvite.text)}</textarea>
 <div class="row"><button class="primary" id="copyPendingInviteBtn">نسخ رسالة الراعي</button>
 <button class="danger small" id="closePendingInviteBtn">أغلقها نهائيًا</button></div></div>`:''}
 <button class="primary" id="shareAppBtn">مشاركة التطبيق</button>
 ${showShareAppForm?`<div class="card"><h3>مشاركة التطبيق مع راعٍ جديد</h3>
 <p class="note">حدّد البلد والمدينة واسم الكنيسة واسم الراعي، وأعطه رقم تعريف ورمزًا شخصيًا ورابط كنيسته الخاص. الرمز يُجزَّأ فورًا ويظهر مرة واحدة في رسالة الدعوة فقط.</p>
 <label>البلد<input id="chCountry" maxlength="60"></label>
 <label>المدينة<input id="chCity" maxlength="60"></label>
 <label>اسم الكنيسة<input id="chName" maxlength="80"></label>
 <label>اسم الراعي<input id="chPastor" maxlength="60"></label>
 <label>رقم تعريف الراعي<input id="chCode" inputmode="numeric" maxlength="20"></label>
 <label>رمز الراعي<input id="chPin" type="password" maxlength="30" autocomplete="new-password"></label>
 <label>رابط الكنيسة الخاص (حروف إنجليزية وأرقام وشرطة)<input id="chSlug" maxlength="40" dir="ltr" placeholder="مثال: kafrbo"></label>
 <p class="note">سيظهر الرابط هكذا: ${esc(appLink())}?church=<span dir="ltr">kafrbo</span>، ومشاركة الراعي تكون لهذا الرابط فقط لا للرابط العام.</p>
 <p class="err" id="chErr" role="alert"></p>
 <button class="primary" id="addChurchBtn">إنشاء الكنيسة وإعطاء الراعي رقمه ورمزه</button></div>`:''}
 ${churches.map(c=>`<div class="card"><div class="row"><b>${esc(c.churchName)}</b><span class="badge ${c.active?'green':'gray'}">${c.active?'مفعّلة':'موقوفة'}</span></div>
 <div class="sub">${esc(c.city)}، ${esc(c.country)} · الراعي: ${esc(c.pastorName)}</div>
 <div class="sub">رمز الكنيسة للأعضاء: ${esc(c.churchCode)} · رقم تعريف الراعي: ${esc(c.code)} · رمز الراعي: لا يظهر بعد التسليم</div>
 <div class="sub">رابط الكنيسة الخاص: <span dir="ltr">${esc(churchLink(c))}</span></div>
 <div class="row">
 <button class="small" data-ch-link="${c.id}">نسخ رابط الكنيسة</button>
 <button class="small" data-ch-edit="${c.id}">تعديل البيانات الوصفية</button>
 ${pendingChurchSeeds[c.id]?`<button class="small" data-ch-finish="${c.id}">إتمام إنشاء صف الكنيسة</button>`:''}
 <button class="small" data-ch-toggle="${c.id}">${c.active?'إيقاف':'تفعيل'}</button>
 <button class="danger small" data-ch-del="${c.id}">حذف</button></div>
 ${editChurchId===c.id?`<div class="editChurchForm"><h3>تعديل بيانات «${esc(c.churchName)}» الوصفية</h3>
 <label>البلد<input id="editCountry" maxlength="60" value="${esc(c.country)}"></label>
 <label>المدينة<input id="editCity" maxlength="60" value="${esc(c.city)}"></label>
 <label>اسم الكنيسة<input id="editName" maxlength="80" value="${esc(c.churchName)}"></label>
 <label>اسم الراعي<input id="editPastor" maxlength="60" value="${esc(c.pastorName)}"></label>
 <label>رابط الكنيسة الخاص<input id="editSlug" maxlength="40" dir="ltr" value="${esc(c.linkSlug)}"></label>
 <p class="note">لا يتضمن التعديل رمز الراعي ولا بيانات الكنيسة الداخلية؛ تغيير اسم الراعي أو الرابط يغيّر ما يدخل به الراعي بعدها.</p>
 <p class="err" id="editChurchErr" role="alert"></p>
 <div class="row"><button class="primary" id="saveChurchEditBtn">حفظ البيانات الوصفية</button>
 <button class="small" id="cancelChurchEditBtn">إلغاء</button></div></div>`:''}
 </div>`).join('')||'<p class="empty">لا كنائس بعد.</p>'}
 ${backupHTML('f')}
 <div class="card"><h3>رمز المؤسس الخاص</h3>
 <p class="note">لصموئيل سمعان المؤسس رمز خاص به وحده، لا يظهر للرعاة ولا للأعضاء ولا يُرسل مع أي دعوة.</p>
 <div class="sub">رقم تعريف المؤسس: ${esc(registry&&registry.founder?registry.founder.code:'')}</div>
 <label>رمز المؤسس الحالي<input id="founderCurPin" type="password" maxlength="30" autocomplete="current-password"></label>
 <label>رمز المؤسس الجديد<input id="founderNewPin" type="password" maxlength="30" autocomplete="new-password"></label>
 <p class="err" id="founderPinErr" role="alert"></p>
 <button class="primary" id="changeFounderPinBtn">تغيير رمز المؤسس الخاص</button></div>
 ${contactHTML()}${themeHTML()}
 <button class="danger" id="founderLogoutBtn">تسجيل خروج المؤسس</button>`;
}
function pastorInviteText(c,pin){
 const NL=String.fromCharCode(10);
 return ['أهلًا '+c.pastorName+'،',
 'أعطيك تطبيق «عند قدمي يسوع» لتنظيم خدمة '+c.churchName+' ('+c.city+'، '+c.country+')، لتعزيز التواصل بين الراعي وأعضاء فريق الخدمة.','',
  'رابط كنيستك الخاص:',churchLink(c),'',
 'نوع الدخول: دخول الراعي','اسم الراعي كما هو: '+c.pastorName,'رقم التعريف: '+c.code,'رمز الراعي: '+pin,'رمز الكنيسة للأعضاء: '+c.churchCode,'',
 'هذا الرمز مربوط باسمك وبكنيستك وبرابطها الخاص، ولا يعمل لغيرك ولا لكنيسة أخرى. شارك رابط كنيستك فقط مع أعضاء فريق خدمتك، لا الرابط العام. بعد دخولك تقدر تغيير رمزك بنفسك من الإعدادات، فلا يقدر المؤسس رؤيته ولا إعادة ضبطه بعد تسليمك الكنيسة.','',
 'من داخل التطبيق تضيف أعضاء فريق خدمتك وترسل لكل عضو رسالة دعوته.',
 'طلب التطبيق لكنيسة أخرى يتم من الأخ صموئيل سمعان: '+FOUNDER_PHONE,
 'الرمز خاص بك، لا تشاركه مع أحد.'].join(NL);
}
async function copyText(text,okMsg){
 try{
  if(navigator.clipboard&&navigator.clipboard.writeText)await navigator.clipboard.writeText(text);
  else{const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.focus();ta.select();const ok=document.execCommand&&document.execCommand('copy');ta.remove();if(!ok)throw new Error('copy')}
  toast(okMsg);return true;
 }catch(e){toast('تعذّر النسخ التلقائي. انسخ البيانات يدويًا.','err');return false}
}
function bindFounder(){
 bindTheme();bindBackup('f');
 const copyInvite=document.getElementById('copyPendingInviteBtn');
 if(copyInvite)copyInvite.onclick=()=>{if(pendingPastorInvite)copyText(pendingPastorInvite.text,'نُسخت رسالة الراعي، الصقها وأرسلها إليه الآن؛ لن تظهر مجددًا.')};
 const closeInvite=document.getElementById('closePendingInviteBtn');
 if(closeInvite)closeInvite.onclick=()=>{pendingPastorInvite=null;render();toast('أُغلقت رسالة الدعوة نهائيًا؛ رمز الراعي لا يظهر بعد الآن.')};
 const shareApp=document.getElementById('shareAppBtn');
 if(shareApp)shareApp.onclick=()=>{showShareAppForm=!showShareAppForm;render();if(showShareAppForm){const el=document.getElementById('chCountry');if(el)el.focus()}};
 const changeFounderPin=document.getElementById('changeFounderPinBtn');
 if(changeFounderPin)changeFounderPin.onclick=()=>guard('changeFounderPin',changeFounderPin,async()=>{
  const cur=document.getElementById('founderCurPin').value.trim(),next=document.getElementById('founderNewPin').value.trim();
  const err=document.getElementById('founderPinErr');
  if(next.length<4){err.textContent='رمز المؤسس الجديد قصير، اختر 4 خانات على الأقل.';return}
  const loaded=await loadRegistry();
  if(!loaded.ok){render(true);const e2=document.getElementById('founderPinErr');if(e2)e2.textContent=loaded.detail||'لا يوجد اتصال الآن.';return}
  if(!registry.founder||!(await verifyPersonPin(registry.founder,cur))){render(true);const e2=document.getElementById('founderPinErr');if(e2)e2.textContent='رمز المؤسس الحالي غير صحيح.';return}
  const oldHash=registry.founder.pinHash,oldSalt=registry.founder.pinSalt;
  const cred=await makePinCredential(next);
  registry.founder.pinHash=cred.pinHash;registry.founder.pinSalt=cred.pinSalt;registry.founder._u=nowISO();
  const ok=await saveRegistry(founderCred);
  if(!ok){registry.founder.pinHash=oldHash;registry.founder.pinSalt=oldSalt;render(true);const e2=document.getElementById('founderPinErr');if(e2)e2.textContent='تعذّر الحفظ، تحقق من الاتصال.';return}
  if(founderCred){founderCred.pin=next;saveFounderCred()}
  render();toast('تم تغيير رمز المؤسس الخاص بك وحدك.');
 });
 const add=document.getElementById('addChurchBtn');
 if(add)add.onclick=()=>guard('addChurch',add,async()=>{
  const v=id=>document.getElementById(id).value.trim();
  const country=v('chCountry'),city=v('chCity'),name=v('chName'),pastor=v('chPastor'),code=v('chCode'),pin=v('chPin'),slug=normalizeChurchSlug(v('chSlug'));
  const err=document.getElementById('chErr');
  if(!country||!city||!name||!pastor||!code||!pin||!slug){err.textContent='املأ كل الحقول: البلد والمدينة والكنيسة واسم الراعي ورقم التعريف والرمز ورابط الكنيسة الخاص.';return}
  if(!validChurchSlug(slug)){err.textContent='رابط الكنيسة غير صالح: 3 إلى 40 حرفًا إنجليزيًا صغيرًا أو رقمًا أو شرطة، ويبدأ وينتهي بحرف أو رقم.';return}
  if(pin.length<4){err.textContent='رمز الراعي قصير، اختر 4 خانات على الأقل.';return}
  const loaded=await loadRegistry();
  if(!loaded.ok){render(true);const e2=document.getElementById('chErr');if(e2)e2.textContent=loaded.detail||'لا يوجد اتصال الآن.';return}
  if(registry.churches.some(c=>c.code===code)){render(true);const e2=document.getElementById('chErr');if(e2)e2.textContent='رقم تعريف الراعي مستعمل لكنيسة أخرى. اختر رقمًا آخر.';return}
  if(registry.churches.some(c=>churchSlug(c)===slug)){render(true);const e2=document.getElementById('chErr');if(e2)e2.textContent='رابط الكنيسة مستعمل لكنيسة أخرى. اختر رابطًا آخر.';return}
  let churchCode='';do{churchCode='CH-'+Math.random().toString(36).slice(2,7).toUpperCase()}while(registry.churches.some(c=>c.churchCode===churchCode));
  const pastorCred=await makePinCredential(pin); // يُجزَّأ فورًا؛ لا يُحفظ واضحًا ولا في السجل
  const church={id:uid(),country:country,city:city,churchName:name,pastorName:pastor,code:code,churchCode:churchCode,linkSlug:slug,active:true,createdAt:nowISO(),_u:nowISO()};
  registry.churches.push(church);
  const ok=await saveRegistry();
  if(!ok){registry.churches=registry.churches.filter(c=>c.id!==church.id);toast('تعذّر الحفظ، تحقق من الاتصال.','err');render(true);return}
  const seedData=buildChurchSeed(church,pastorCred);
  const created=await gateway({action:'create',rowId:'ajf-church-'+church.id,code:founderCred.code,pin:founderCred.pin,data:seedData});
  if(!created.ok){
   pendingChurchSeeds[church.id]={seed:seedData,pin:pin};
   registry.churches=registry.churches.filter(c=>c.id!==church.id);
   const rolledBack=await saveRegistry();
   if(rolledBack){delete pendingChurchSeeds[church.id];toast('تعذّر إنشاء صف بيانات الكنيسة، فأُلغي إنشاؤها: '+(created.detail||''),'err')}
   else{registry.churches.push(church);toast('تعذّر إنشاء صف بيانات الكنيسة والتراجع عنه؛ اضغط «إتمام إنشاء صف الكنيسة» عند عودة الاتصال.','err')}
   render();return;
  }
  showShareAppForm=false;
  pendingPastorInvite={churchId:church.id,text:pastorInviteText(church,pin)};
  render();toast('أُنشئت كنيسة «'+name+'» وفُعّلت. انسخ رسالة الراعي الآن؛ تظهر مرة واحدة فقط.');
 });
 document.querySelectorAll('[data-ch-finish]').forEach(el=>el.onclick=()=>guard('finish'+el.dataset.chFinish,el,async()=>{
  const pending=pendingChurchSeeds[el.dataset.chFinish];
  const c=registry.churches.find(x=>x.id===el.dataset.chFinish);
  if(!pending||!c){render();return}
  const created=await gateway({action:'create',rowId:'ajf-church-'+c.id,code:founderCred.code,pin:founderCred.pin,data:pending.seed});
  if(!created.ok&&created.reason!=='row-exists'){toast('تعذّر إتمام إنشاء صف الكنيسة: '+(created.detail||''),'err');return}
  pendingPastorInvite={churchId:c.id,text:pastorInviteText(c,pending.pin)};
  delete pendingChurchSeeds[c.id];
  render();toast('اكتمل إنشاء كنيسة «'+c.churchName+'». انسخ رسالة الراعي الآن؛ تظهر مرة واحدة فقط.');
 }));
 document.querySelectorAll('[data-ch-link]').forEach(el=>el.onclick=()=>{
  const c=registry.churches.find(x=>x.id===el.dataset.chLink);
  if(c)copyText(churchLink(c),'نُسخ رابط كنيسة «'+c.churchName+'» الخاص.');
 });
 document.querySelectorAll('[data-ch-edit]').forEach(el=>el.onclick=()=>{editChurchId=editChurchId===el.dataset.chEdit?null:el.dataset.chEdit;render()});
 const cancelEdit=document.getElementById('cancelChurchEditBtn');
 if(cancelEdit)cancelEdit.onclick=()=>{editChurchId=null;render()};
 const saveEdit=document.getElementById('saveChurchEditBtn');
 if(saveEdit)saveEdit.onclick=()=>guard('saveChurchEdit',saveEdit,async()=>{
  const v=id=>document.getElementById(id).value.trim();
  const country=v('editCountry'),city=v('editCity'),name=v('editName'),pastor=v('editPastor'),slug=normalizeChurchSlug(v('editSlug'));
  const err=document.getElementById('editChurchErr');
  if(!country||!city||!name||!pastor||!slug){err.textContent='املأ البلد والمدينة واسم الكنيسة واسم الراعي ورابطها الخاص.';return}
  if(!validChurchSlug(slug)){err.textContent='رابط الكنيسة غير صالح: 3 إلى 40 حرفًا إنجليزيًا صغيرًا أو رقمًا أو شرطة.';return}
  const loaded=await loadRegistry();
  if(!loaded.ok){render(true);const e2=document.getElementById('editChurchErr');if(e2)e2.textContent=loaded.detail||'لا يوجد اتصال الآن.';return}
  const c=registry.churches.find(x=>x.id===editChurchId);
  if(!c){editChurchId=null;render();return}
  if(registry.churches.some(x=>x.id!==c.id&&churchSlug(x)===slug)){render(true);const e2=document.getElementById('editChurchErr');if(e2)e2.textContent='رابط الكنيسة مستعمل لكنيسة أخرى.';return}
  Object.assign(c,{country:country,city:city,churchName:name,pastorName:pastor,linkSlug:slug,_u:nowISO()});
  const ok=await saveRegistry();
  if(ok)editChurchId=null;
  render();toast(ok?'حُفظت البيانات الوصفية للكنيسة.':'تعذّر الحفظ، تحقق من الاتصال.',ok?'ok':'err');
 });
 document.querySelectorAll('[data-ch-toggle]').forEach(el=>el.onclick=()=>guard('toggle'+el.dataset.chToggle,el,async()=>{
  const loaded=await loadRegistry();
  if(!loaded.ok){toast(loaded.detail||'لا يوجد اتصال الآن.','err');return}
  const c=registry.churches.find(x=>x.id===el.dataset.chToggle);if(!c){render();return}
  c.active=!c.active;c._u=nowISO();
  const ok=await saveRegistry();render();
  toast(ok?(c.active?'فُعّلت الكنيسة.':'أُوقفت الكنيسة، لن يقدر راعيها ولا أعضاؤها الدخول.'):'تعذّر الحفظ، تحقق من الاتصال.',ok?'ok':'err');
 }));
 document.querySelectorAll('[data-ch-del]').forEach(el=>el.onclick=()=>guard('delCh'+el.dataset.chDel,el,async()=>{
  const c=registry.churches.find(x=>x.id===el.dataset.chDel);
  if(!confirm('حذف كنيسة «'+(c?c.churchName:'')+'» من السجل؟ لن يقدر راعيها ولا أعضاؤها الدخول بعدها.'))return;
  const loaded=await loadRegistry();
  if(!loaded.ok){toast(loaded.detail||'لا يوجد اتصال الآن.','err');return}
  registry.churches=registry.churches.filter(x=>x.id!==el.dataset.chDel);
  registry.deletedChurches.push({id:el.dataset.chDel,at:nowISO()});
  delete pendingChurchSeeds[el.dataset.chDel];
  const ok=await saveRegistry();render();
  toast(ok?'حُذفت الكنيسة من السجل.':'تعذّر الحفظ، تحقق من الاتصال.',ok?'ok':'err');
 }));
 const out=document.getElementById('founderLogoutBtn');
 if(out)out.onclick=()=>{
  showShareAppForm=false;founderSession=false;founderCred=null;registry=null;
  pendingPastorInvite=null;pendingChurchSeeds={};editChurchId=null;restoreState=null;
  clearFounderCred();
  authGate=null;render();toast('تم تسجيل خروج المؤسس.');
 };
}
function loginHTML(role){
 const titles={founder:'دخول المؤسس',pastor:'دخول الراعي',member:'دخول العضو'};
 const notes={
  founder:'الأخ صموئيل سمعان فقط، برقم تعريفه ورمزه.',
  pastor:'ادخل اسمك ورقم تعريفك ورمزك كما حددها الأخ صموئيل سمعان معًا لكنيستك. الرمز مربوط باسمك وبكنيستك وبرابطها الخاص، ولا يعمل لغيرك.',
  member:linkChurch?'ادخل رقم تعريفك ورمزك الشخصي الواحد لكل خدماتك في '+linkChurch.churchName+'.':'ادخل رمز الكنيسة الذي أرسله لك راعي كنيستك، مع رقم تعريفك ورمزك الشخصي الواحد لكل خدماتك.'};
 return `<div class="auth"><button class="back gateBack" id="gateBackBtn">→ رجوع إلى بوابة الدخول</button>${authHeaderHTML()}
<h2>${titles[role]}</h2><p class="note">${notes[role]}</p>
${role==='pastor'?'<label>اسم الراعي كما حدده الأخ صموئيل سمعان<input id="loginPastorName" autocomplete="name" maxlength="60" placeholder="الاسم الكامل"></label>':''}
${role==='member'&&!linkChurch?'<label>رمز الكنيسة<input id="loginChurchCode" autocomplete="off" maxlength="20" placeholder="مثال: CH-XXXXX"></label>':''}
<label>رقم التعريف<input id="loginCode" inputmode="numeric" autocomplete="username" maxlength="20"></label>
<label>الرمز<input id="loginPin" type="password" autocomplete="current-password" maxlength="30"></label>
<p class="err" id="authErr" role="alert">${esc(authError)}</p><button class="primary" id="loginBtn">${titles[role]}</button>${role==='founder'?backupHTML('a'):''}</div>`;
}
function setupHTML(){return `<div class="auth"><button class="back gateBack" id="gateBackBtn">→ رجوع إلى بوابة الدخول</button>${authHeaderHTML()}
<h2>أول خطوة: إنشاء حساب المؤسس</h2><p class="note">المؤسس هو الأخ صموئيل سمعان وحده. منه وحده يصدر رقم تعريف ورمز راعٍ لكل كنيسة جديدة، وبيانات كل كنيسة تُغلق عليه بعد تسليمها لراعيها.</p>
<label>اسم المؤسس<input id="pName" maxlength="60" value="صموئيل سمعان" readonly></label>
<label>رقم تعريف المؤسس<input id="pCode" inputmode="numeric" maxlength="20"></label>
<label>رمز المؤسس<input id="pPin" type="password" maxlength="30" autocomplete="new-password"></label>
<p class="err" id="authErr" role="alert">${esc(authError)}</p><button class="primary" id="setupBtn">إنشاء حساب المؤسس</button>${backupHTML('a')}</div>`}
function enterKey(ids,btnId){
 ids.forEach(id=>{const el=document.getElementById(id);if(el)el.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const b=document.getElementById(btnId);if(b)b.click()}})});
}
function bindAuth(){
 bindTheme();bindBackup('a');
 const retryChurchLink=document.getElementById('retryChurchLinkBtn');
 if(retryChurchLink)retryChurchLink.onclick=async()=>{linkChurchState='loading';render();await resolveLinkChurch();render(true)};
 const gatePastor=document.getElementById('gatePastorBtn');
 if(gatePastor)gatePastor.onclick=()=>{authGate='pastor';authError='';render()};
 const gateMember=document.getElementById('gateMemberBtn');
 if(gateMember)gateMember.onclick=()=>{authGate='member';authError='';render()};
 const gateFounder=document.getElementById('gateFounderBtn');
 if(gateFounder)gateFounder.onclick=async()=>{authGate='founder';authError='';await loadMeta({});render()};
 const gateBack=document.getElementById('gateBackBtn');
 if(gateBack)gateBack.onclick=()=>{authGate=null;authError='';render()};
 enterKey(['loginPastorName','loginChurchCode','loginCode','loginPin'],'loginBtn');
 enterKey(['pCode','pPin'],'setupBtn');
 const login=document.getElementById('loginBtn');
 if(login)login.onclick=()=>guard('login',login,async()=>{
  const role=authGate;
  const code=document.getElementById('loginCode').value.trim(),pin=document.getElementById('loginPin').value.trim();
  const churchCodeEl=document.getElementById('loginChurchCode');
  const churchCode=linkChurch?linkChurch.churchCode:(churchCodeEl?churchCodeEl.value.trim().toUpperCase():'');
  const pastorNameEl=document.getElementById('loginPastorName');
  const pastorName=pastorNameEl?pastorNameEl.value.trim():'';
  if(!code||!pin||(role==='member'&&!churchCode)||(role==='pastor'&&!pastorName)){setAuthError(role==='member'?'أدخل رمز الكنيسة ورقم التعريف والرمز.':role==='pastor'?'أدخل اسم الراعي ورقم التعريف والرمز كما حددها الأخ صموئيل سمعان.':'أدخل رقم التعريف والرمز.');return}
  setAuthError('');
  const now=nowISO();
  if(role==='founder'){
   const loaded=await loadRegistry({code:code,pin:pin});
   if(!loaded.ok){
    if(loaded.reason==='registry-not-found'){founderExists=false;render(true);toast('لا يوجد حساب مؤسس بعد، أنشئه أولًا.','warn');return}
    setAuthError(loaded.reason==='bad-credentials'?'رقم التعريف أو الرمز غير صحيح.':(loaded.detail||'لا يوجد اتصال الآن.'));
    return;
   }
   founderCred={code:code,pin:pin};founderSession=true;saveFounderCred();
   authGate=null;authError='';render();
   toast(loaded.pending?'أهلًا بك أيها المؤسس. ترحيل حماية قديم لم يكتمل بعد لتعذر الوصول إلى الوسيط.':'أهلًا بك أيها المؤسس.',loaded.pending?'warn':'ok');
   return;
  }
  // راعٍ/عضو: بيانات وصفية غير حساسة أولًا لتحديد الكنيسة، ثم قراءة صفها
  // وحده عبر الوسيط باعتماد الشخص نفسه. لا سجل مؤسس ولا بيانات كنيسة قبل الدخول.
  let meta=null;
  if(linkChurchSlug){
   meta=await resolveLinkChurch();
   if(!meta){setAuthError(linkChurchState==='invalid'?'رابط الكنيسة غير صحيح. تأكد منه من راعي كنيستك.':'لا يوجد اتصال الآن للتحقق من رابط كنيستك.');render(true);return}
  }else{
   const res=await loadMeta(role==='pastor'?{pastorCode:code}:{churchCode:churchCode});
   if(!res.ok){setAuthError(res.detail||'لا يوجد اتصال الآن.');return}
   meta=res.meta;
  }
  if(!meta){
   setAuthError(role==='pastor'
    ?'رقم تعريف الراعي غير صحيح، أو لم يفعّل الأخ صموئيل سمعان كنيستك بعد. طلب التطبيق يتم من الأخ صموئيل سمعان.'
    :'رمز الكنيسة غير صحيح. تأكد منه من راعي كنيستك.');
   return;
  }
  if(meta.active===false){setAuthError(role==='pastor'?'هذه الكنيسة موقوفة حاليًا. تواصل مع الأخ صموئيل سمعان.':'هذه الكنيسة موقوفة حاليًا. تواصل مع راعي كنيستك.');return}
  if(role==='pastor'&&normalizePastorName(pastorName)!==normalizePastorName(meta.pastorName)){
   setAuthError('اسم الراعي لا يطابق الاسم الذي حدده الأخ صموئيل سمعان لهذه الكنيسة.');return;
  }
  const opened=await openChurch(meta,{code:code,pin:pin},role);
  if(!opened.ok){
   if(opened.reason==='network'&&await tryOfflineLocalLogin(meta,code,pin,role)){
    authGate=null;authError='';stack=[{screen:'home'}];viewMonth=null;render();
    toast('دخلت ببيانات هذا الجهاز المحفوظة لانقطاع الاتصال؛ ستتم المزامنة عند عودته.','warn');
    return;
   }
   if(opened.reason==='bad-credentials')setAuthError(role==='pastor'
    ?'رقم التعريف أو رمز الراعي غير صحيح لهذه الكنيسة.'
    :'رقم التعريف أو الرمز غير صحيح في هذه الكنيسة. تأكد أنك اخترت نوع الدخول الصحيح.');
   else if(opened.reason==='church-inactive')setAuthError('هذه الكنيسة موقوفة حاليًا.');
   else if(opened.reason==='row-not-found')setAuthError(role==='pastor'
    ?'بيانات كنيستك غير مهيأة بعد؛ تواصل مع الأخ صموئيل سمعان.'
    :'بيانات كنيستك غير مهيأة بعد؛ تواصل مع راعي كنيستك.');
   else setAuthError(opened.detail||'تعذّر فتح بيانات الكنيسة، تحقق من الاتصال.');
   render(true);return;
  }
  const person=me();
  if(person){
   if(role==='member'&&!person.joinedAt)person.joinedAt=now;
   person.lastLogin=now;person.lastSeen=now;person.presenceAt=now;
  }
  await save();authGate=null;authError='';stack=[{screen:'home'}];viewMonth=null;render();tagPushSubscription();
  toast(role==='pastor'?'أهلًا بك، تم دخول الراعي إلى '+meta.churchName+'.':'أهلًا بك، تم دخول العضو بنجاح.');
 });
 const setup=document.getElementById('setupBtn');
 if(setup)setup.onclick=()=>guard('setup',setup,async()=>{
  const code=document.getElementById('pCode').value.trim(),pin=document.getElementById('pPin').value.trim();
  if(!code||!pin){setAuthError('املأ رقم التعريف والرمز.');return}
  if(pin.length<4){setAuthError('الرمز قصير، اختر 4 خانات على الأقل.');return}
  const metaRes=await loadMeta({});
  if(!metaRes.ok){setAuthError(metaRes.detail||'لا يوجد اتصال الآن، فلا يمكن إنشاء حساب المؤسس.');return}
  if(metaRes.founderExists){founderExists=true;render(true);toast('يوجد حساب مؤسس من قبل، ادخل برقمك ورمزك.','warn');return}
  const cred=await makePinCredential(pin);
  const newRegistry={founder:{name:FOUNDER_NAME,code:code,pinHash:cred.pinHash,pinSalt:cred.pinSalt,_u:nowISO()},churches:[],deletedChurches:[]};
  const created=await gateway({action:'create',rowId:REGISTRY_ROW,code:code,pin:pin,data:newRegistry});
  if(!created.ok){
   if(created.reason==='row-exists'){founderExists=true;render(true);toast('يوجد حساب مؤسس من قبل، ادخل برقمك ورمزك.','warn');return}
   setAuthError(created.detail||'تعذّر الحفظ، تحقق من الاتصال وحاول مجددًا.');return;
  }
  registry=newRegistry;founderExists=true;
  founderCred={code:code,pin:pin};founderSession=true;saveFounderCred();
  authGate=null;authError='';render();toast('تم إنشاء حساب المؤسس. أضف أول كنيسة من هنا.');
 });
}
function homeHTML(){
 const m=me();
 return `${appUpdatePanelHTML()}${pastorKeyWarningHTML()}<h2>خدمات الكنيسة</h2>${!isPastor()?`<p class="note">خدماتك: ${m.services.length?m.services.map(esc).join('، '):'لا خدمة معيّنة بعد'}</p>`:''}
 ${isPastor()?`<div class="card"><h3>إضافة خدمة جديدة</h3>
 <label>اسم الخدمة<input id="newServiceName" maxlength="60" placeholder="مثال: خدمة الزيارات"></label>
 <button class="primary" id="addServiceBtn">إضافة الخدمة</button></div>`:''}
 <div class="grid">${db.services.map(svc=>{const s=svc.name;const visible=canSeeService(s);const n=visible?db.members.filter(x=>x.services.includes(s)).length:0;const mine=!isPastor()&&m.services.includes(s);
 return `<div class="card svc"><button class="svcOpen" data-service="${esc(s)}"><b>${esc(s)}</b><span>${visible&&n?membersCountText(n):'فارغة حاليًا'}</span>${mine?'<span class="badge gold">أخدم فيها ★</span>':''}</button>
 ${isPastor()?`<span class="row"><button class="small" data-edit-service="${svc.id}">تعديل الاسم</button><button class="danger small" data-del-service="${svc.id}">حذف</button></span>`:''}</div>`}).join('')||'<p class="empty">لا خدمات بعد.</p>'}</div>`;
}
function serviceHTML(name){
 if(!servicesList().includes(name))return `${backBtn()}<p class="empty">خدمة غير موجودة.</p>`;
 const list=visibleServiceMembers(name);
 return `${backBtn()}<h2>${esc(name)}</h2><p class="note">${list.length?membersCountText(list.length)+' في هذه الخدمة':'فارغة حاليًا'}</p>
 ${list.length?list.map(x=>`<div class="card row"><b>${esc(x.name)}</b><span class="badge ${x.joinedAt?'green':'gray'}">${x.joinedAt?'منضم':'لم ينضم بعد'}</span></div>`).join(''):'<p class="empty">لا أعضاء معيّنين في هذه الخدمة بعد.</p>'}
 ${isPastor()?`<div class="card"><h3>تعديل هذه الخدمة</h3>
 <label>اسم الخدمة<input id="editServiceName" maxlength="60" value="${esc(name)}"></label>
 <div class="row"><button class="primary" id="saveServiceBtn" style="width:auto">حفظ الاسم</button>
 <button class="danger small" id="delServiceBtn">حذف الخدمة</button></div></div>
 <button class="primary" id="addToService">إضافة شخص جديد لهذه الخدمة</button>`:''}`;
}
function scheduleHTML(){
 const month=shownMonth();const rows=monthRows(month);const m=me();
 const myDuties=dutyResponsesOf(db.session.id||'').filter(d=>d.date.startsWith(month));
 const today=new Date();const todayStr=today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0')+'-'+String(today.getDate()).padStart(2,'0');
 return `<h2>مناسبات آحاد ${monthLabel(month)}</h2>
 <label>الشهر<input type="month" id="monthInput" value="${month}"></label>
 ${isPastor()?'<button class="danger small" id="clearMonthBtn">إخلاء كل مناسبات هذا الشهر</button>':''}
 ${myDuties.length?`<div class="card gold-bg"><b>مناسباتي هذا الشهر:</b>${myDuties.map(d=>`<div class="row"><span>${dateLabel(d.date)} — ${esc(d.role)}</span>${respBadge(d.resp)}</div>`).join('')}</div>`:''}
 ${rows.map((r,i)=>`<div class="card ${r.date===todayStr?'gold-bg':''}"><b>${dateLabel(r.date)}${r.date===todayStr?' — اليوم':''}</b>
 ${ROLES.map(role=>{
  const assignedId=r.assignments[role]||'';
  const resp=r.responses?r.responses[role]:null;
  if(isPastor()){
   const svcName=roleServiceName(role);
   const inSvc=db.members.filter(x=>x.services.includes(svcName));
   const others=db.members.filter(x=>!x.services.includes(svcName));
   const opt=x=>`<option value="${x.id}" ${assignedId===x.id?'selected':''}>${esc(x.name)}</option>`;
   return `<label class="roleRow">${role}<select data-row="${i}" data-role="${role}" aria-label="مناسبة ${role}"><option value="">—</option>
    ${inSvc.length?`<optgroup label="أعضاء ${esc(svcName)}">${inSvc.map(opt).join('')}</optgroup>`:''}
    ${others.length?`<optgroup label="بقية الأعضاء">${others.map(opt).join('')}</optgroup>`:''}</select></label>
    ${assignedId?`<div class="row respRow"><span class="sub">ردّ ${esc(memberName(assignedId))}:</span>${respBadge(resp)}</div>`:''}
    ${assignedId&&db.session.id&&assignedId===db.session.id?`<div class="dutyReply"><div class="row"><span class="sub">ردّك على هذه المناسبة:</span>${respBadge(resp)}</div><input id="reason-${i}-${role}" maxlength="200" placeholder="سبب الاعتذار (اختياري)" value="${resp&&resp.reason?esc(resp.reason):''}"><div class="row btnRow"><button class="small confirmBtn" data-duty="confirmed" data-row="${i}" data-role="${role}">✓ تأكيد الحضور</button><button class="small apologizeBtn" data-duty="apologized" data-row="${i}" data-role="${role}">اعتذار</button></div></div>`:''}`;
  }
  const mine=assignedId===db.session.id;
  const visible=mine||canSeeService(roleServiceName(role));
  return `<div class="row"><span>${role}</span><b class="${mine?'mine':''}">${esc(visible?(memberName(assignedId)||'—'):'—')}</b></div>
   ${mine?`<div class="dutyReply">
     <div class="row"><span class="sub">ردّك على هذه المناسبة:</span>${respBadge(resp)}</div>
     <input id="reason-${i}-${role}" maxlength="200" placeholder="سبب الاعتذار (اختياري)" value="${resp&&resp.reason?esc(resp.reason):''}">
     <div class="row btnRow">
      <button class="small confirmBtn" data-duty="confirmed" data-row="${i}" data-role="${role}">✓ تأكيد الحضور</button>
      <button class="small apologizeBtn" data-duty="apologized" data-row="${i}" data-role="${role}">اعتذار</button>
     </div></div>`:''}`;
 }).join('')}
 </div>`).join('')}`;
}
function notifTargetOptions(name,selected){
 // قسم الإشعارات للإرسال للخدمات فقط؛ الإرسال لعضو من قسم الأعضاء.
 const opt=(val,label)=>`<label class="targetOpt"><input type="radio" name="${esc(name)}" value="${esc(val)}" ${selected===val?'checked':''}><span>${label}</span></label>`;
 const sel=servicesList().includes(selected)?selected:servicesList()[0];
 return `<div class="targetList" role="radiogroup" aria-label="إلى أي خدمة يُرسل الإشعار">`
  +servicesList().map(sv=>opt(sv,'خدمة: '+esc(sv))).join('')
  +`</div><p class="note">للإرسال لعضو محدد: من قسم الأعضاء اضغط «إرسال إشعار» بجانب اسمه.</p>`;
}
function notifTargetValue(name){
 const el=document.querySelector('input[name="'+name+'"]:checked');
 return el?el.value:servicesList()[0];
}
function notifTargetLabel(n){
 if(n.targetPersonId)return 'خاص: '+(memberName(n.targetPersonId)||'شخص لم يعد مسجّلًا');
 return n.target;
}

/* ---------- صور وجداول (معرض يراه الكل) ---------- */
const MAX_GALLERY_ITEMS=12;
const MAX_IMAGE_CHARS=420000; // نحو 315 كيلوبايت للصورة بعد الضغط
const MAX_GALLERY_CHARS=3500000; // حدّ مجموع المعرض حتى لا تثقل المزامنة
function galleryChars(){return (db.gallery||[]).reduce((sum,g)=>sum+(g.dataUrl?g.dataUrl.length:0),0)}
function validateGalleryAdd(title,dataUrl){
 if(!title||!title.trim())return 'اكتب عنوان الصورة أولًا.';
 if(!dataUrl||!String(dataUrl).startsWith('data:image/'))return 'اختر صورة صحيحة أولًا.';
 if(dataUrl.length>MAX_IMAGE_CHARS)return 'الصورة كبيرة حتى بعد الضغط. اختر صورة أصغر.';
 if((db.gallery||[]).length>=MAX_GALLERY_ITEMS)return 'المعرض ممتلئ ('+MAX_GALLERY_ITEMS+' صور كحد أقصى). احذف صورة قديمة أولًا.';
 if(galleryChars()+dataUrl.length>MAX_GALLERY_CHARS)return 'مجموع حجم الصور بلغ الحد الأقصى للمزامنة. احذف صورة قديمة أولًا.';
 return '';
}
function compressImageFile(file){
 return new Promise((resolve,reject)=>{
  if(!file||!/^image\//.test(file.type||'')){reject(new Error('هذا الملف ليس صورة.'));return}
  const url=URL.createObjectURL(file);
  const img=new Image();
  if(window.createImageBitmap){
   createImageBitmap(file,{imageOrientation:'from-image'}).then(bmp=>{
    try{
     let w=bmp.width,h=bmp.height;const maxDim=1280;
     if(Math.max(w,h)>maxDim){const k=maxDim/Math.max(w,h);w=Math.round(w*k);h=Math.round(h*k)}
     let dataUrl='';
     for(let attempt=0;attempt<8;attempt++){
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,w,h);ctx.drawImage(bmp,0,0,w,h);
      dataUrl=canvas.toDataURL('image/jpeg',Math.max(0.45,0.82-attempt*0.07));
      if(dataUrl.length<=MAX_IMAGE_CHARS)break;
      w=Math.max(320,Math.round(w*0.8));h=Math.max(240,Math.round(h*0.8));
     }
     URL.revokeObjectURL(url);
     if(dataUrl.length>MAX_IMAGE_CHARS)reject(new Error('الصورة كبيرة حتى بعد الضغط. اختر صورة أصغر.'));
     else resolve(dataUrl);
    }catch(e){URL.revokeObjectURL(url);reject(e)}
   }).catch(()=>{img.src=url});
   return;
  }
  img.onload=()=>{
   try{
    let w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
    if(!w||!h)throw new Error('تعذّرت قراءة الصورة.');
    const maxDim=1280;
    if(Math.max(w,h)>maxDim){const k=maxDim/Math.max(w,h);w=Math.round(w*k);h=Math.round(h*k)}
    let dataUrl='';
    for(let attempt=0;attempt<8;attempt++){
     const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
     const ctx=canvas.getContext('2d');
     ctx.fillStyle='#ffffff';ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);
     dataUrl=canvas.toDataURL('image/jpeg',Math.max(0.45,0.82-attempt*0.07));
     if(dataUrl.length<=MAX_IMAGE_CHARS)break;
     w=Math.max(320,Math.round(w*0.8));h=Math.max(240,Math.round(h*0.8));
    }
    URL.revokeObjectURL(url);
    if(dataUrl.length>MAX_IMAGE_CHARS)reject(new Error('الصورة كبيرة حتى بعد الضغط. اختر صورة أصغر.'));
    else resolve(dataUrl);
   }catch(e){URL.revokeObjectURL(url);reject(e)}
  };
  img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('تعذّرت قراءة الصورة. جرّب صورة أخرى.'))};
  img.src=url;
 });
}
function galleryHTML(){
 const list=(db.gallery||[]).slice().sort((a,b)=>new Date(b.at||0)-new Date(a.at||0));
 return `<h2>صور وجداول</h2>
 <p class="note">صور وجداول تخص الخدمة، يراها الكل داخل التطبيق.</p>
 ${isPastor()?`<div class="card"><h3>إضافة صورة أو جدول</h3>
 <label>عنوان الصورة<input id="galleryTitle" maxlength="80" placeholder="مثال: جدول خدمة آحاد كانون الثاني"></label>
 <label>الصورة من الجهاز<input id="galleryFile" type="file" accept="image/*"></label>
 <div id="galleryChosen">${pendingGalleryFile?`<p class="note">الصورة المختارة: ${esc(pendingGalleryFile.name)} ✓ جاهزة للرفع.</p>${pendingGalleryPreview?`<img src="${pendingGalleryPreview}" alt="معاينة الصورة المختارة" style="max-width:100%;max-height:220px;border-radius:12px;display:block;margin:6px 0">`:''}<button class="small" id="clearGalleryFileBtn" type="button">إلغاء اختيار الصورة</button>`:''}</div>
 <p class="note">تُضغط الصورة تلقائيًا قبل الحفظ. الحد الأقصى ${MAX_GALLERY_ITEMS} صورة في المعرض، حتى لا تثقل المزامنة.</p>
 <p class="err" id="galleryErr" role="alert"></p>
 <button class="primary" id="addGalleryBtn">رفع الصورة</button></div>`:''}
 ${list.length?`<div class="galleryGrid">${list.map(g=>`<div class="card galleryItem">
  <img src="${g.dataUrl}" alt="${esc(g.title)}" loading="lazy">
  <b>${esc(g.title)}</b><div class="sub">${fmtDate(g.at)}</div>
  ${isPastor()?`<label>تعديل العنوان<input id="galleryTitle-${g.id}" maxlength="80" value="${esc(g.title)}"></label>
  <div class="row"><button class="small" data-save-gallery="${g.id}">حفظ العنوان</button>
  <button class="danger small" data-del-gallery="${g.id}">حذف الصورة</button></div>`:''}
 </div>`).join('')}</div>`:'<p class="empty">لا صور بعد.</p>'}`;
}
function notificationsHTML(){
 const list=myNotifications().slice().reverse();const m=me();
 return `<h2>الإشعارات</h2>
 ${pastorKeyWarningHTML()}
 ${isPastor()?`<div class="card"><h3>إرسال إشعار</h3>
 <div class="targetField"><span class="targetLabel">إلى</span>${notifTargetOptions('nTarget',servicesList()[0])}</div>
 <p class="note">هنا الإرسال للخدمات فقط. للإرسال لعضو محدد، من قسم الأعضاء اضغط «إرسال إشعار» بجانب اسمه، وردّه يظهر لك فقط.</p>
 <label>النص<textarea id="nText" rows="3" maxlength="500"></textarea></label>
 ${pushKeySetupHTML('notif',true)}
 <p class="err" id="notifErr" role="alert"></p><button class="primary" id="sendNotif">إرسال الإشعار</button>
 ${lastPushResult?`<p class="${lastPushResult.ok?'sub':'err'}">نتيجة آخر إرسال فوري (${fmtDate(lastPushResult.at)}): ${esc(lastPushResult.text)}</p>`:''}</div>`:''}
 ${list.length?list.map(n=>{
  const replies=(n.replies||[]).filter(r=>isPastor()||r.memberId===db.session.id||r.memberId==='pastor');
  const editing=isPastor()&&editNotifId===n.id;
  return `<div class="card"><div class="row"><span class="badge gold">${esc(notifTargetLabel(n))}</span><span class="sub">${fmtDate(n.at)}</span></div>
  ${editing?`<div class="targetField"><span class="targetLabel">إلى</span>${notifTargetOptions('editTarget-'+n.id,n.targetPersonId?'person:'+n.targetPersonId:n.target)}</div>
   <label>النص<textarea id="editText-${n.id}" rows="3" maxlength="500">${esc(n.text)}</textarea></label>
   <div class="row"><button class="primary" data-save-notif="${n.id}" style="width:auto">حفظ التعديل</button>
   <button class="small" data-cancel-notif="1">إلغاء</button></div>`
  :`<p>${esc(n.text)}</p>`}
  ${replies.length?`<div class="replies"><b class="sub">${isPastor()?'الردود ('+replies.length+')':'ردّي'}:</b>
   ${replies.map(r=>{
     const canEdit=isPastor()||r.memberId===db.session.id;
     const editingReply=canEdit&&editReplyId===r.id;
     return `<div class="reply"><b>${esc(r.name)}</b> <span class="sub">${fmtDate(r.at)}</span>
     ${editingReply?`<div class="replyBox"><input id="editReplyText-${r.id}" maxlength="300" value="${esc(r.text)}">
       <button class="small" data-save-reply="${n.id}:${r.id}">حفظ</button>
       <button class="small" data-cancel-reply="1">إلغاء</button></div>`
     :`<div>${esc(r.text)}</div>
       ${canEdit?`<span class="row"><button class="small" data-edit-reply="${r.id}">تعديل الرد</button>
       <button class="danger small" data-del-reply="${n.id}:${r.id}">حذف الرد</button></span>`:''}`}
     </div>`;
   }).join('')}</div>`:''}
  <div class="replyBox">
   <input id="reply-${n.id}" maxlength="300" placeholder="${isPastor()?'ردّ على الأعضاء…':'ردّ على الراعي…'}">
   <button class="small" data-reply="${n.id}">إرسال الرد</button>
  </div>
  ${isPastor()&&!editing?`<span class="row"><button class="small" data-edit-notif="${n.id}">تعديل الإشعار</button>
  <button class="danger small" data-del-notif="${n.id}" aria-label="حذف الإشعار">حذف</button></span>`:''}</div>`;
 }).join(''):'<p class="empty">لا إشعارات بعد.</p>'}`;
}
function roleBadge(x){return '<span class="badge">الصفة: عضو خادم</span>'}
let pendingMemberInvite=null; // رسالة دعوة العضو برمزه، بالذاكرة فقط وتظهر مرة واحدة داخل التطبيق
function generatePin(){
 let s='';
 try{const a=new Uint32Array(1);crypto.getRandomValues(a);s=String(100000+(a[0]%900000))}
 catch(e){s=String(100000+Math.floor(Math.random()*900000))}
 return s;
}
function inviteText(x,pinOnce){
 const NL=String.fromCharCode(10);
 return ['سلام ونعمة '+x.name+'،',
 'أدعوك إلى تطبيق «عند قدمي يسوع» الخاص بـ'+churchName()+(churchPlace()?' ('+churchPlace()+')':'')+'. التطبيق ينظّم خدمة الكنيسة ويعزّز التواصل بين الراعي وأعضاء فريق الخدمة: تتابع منه خدماتك ومناسباتك، وتردّ بتأكيد الحضور أو الاعتذار، وتصلك الإشعارات العامة وإشعارات خدمتك والإشعارات الخاصة بك، وتقدر تردّ على الراعي وتطّلع على صور وجداول الخدمة.','',
 'رابط كنيستك الخاص:',currentChurchLink(),'',
 'نوع الدخول: دخول العضو',
 'رمز الكنيسة: '+(churchCtx?churchCtx.churchCode:''),
 'رقم التعريف: '+x.code,
 'الرمز الشخصي: '+pinOnce,
 x.services&&x.services.length?'خدماتك: '+x.services.join('، '):'','',
 'تعليمات فتح التطبيق وتثبيته:',
 '1. افتح رابط كنيستك الخاص من متصفح Chrome تحديدًا. إن فتح داخل واتساب أو تطبيق آخر، اضغط قائمة النقاط الثلاث واختر «فتح في Chrome» أو «فتح في المتصفح».',
 '2. اختر «دخول العضو»، ثم أدخل رقم التعريف والرمز الشخصي أعلاه (رمز الكنيسة: '+(churchCtx?churchCtx.churchCode:'')+') واضغط «دخول العضو».',
 '3. لتثبيت التطبيق على الهاتف: من قائمة Chrome (النقاط الثلاث) اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»، ثم افتحه بعدها من أيقونته على الشاشة الرئيسية. على الكمبيوتر اضغط أيقونة التثبيت في شريط العنوان إن ظهرت.',
 '4. لتفعيل الإشعارات: بعد الدخول اضغط «تفعيل الإشعارات الفورية» ووافق على السماح بالإشعارات، حتى تصلك حتى والتطبيق مطفي. إن كانت محظورة، فعّلها من إعدادات الموقع أو التطبيق على جهازك، ثم ارجع واضغط «إعادة تفعيل الإشعارات الفورية».','',
 'شارك رابط كنيستك الخاص فقط، لا الرابط العام. الرمز الشخصي خاص بك وحدك، لا تشاركه مع أحد. إن نسيته اطلب من الراعي دعوة جديدة برمز جديد.'].filter(Boolean).join(NL);
}
function showMemberInvite(x,pinOnce){pendingMemberInvite={memberId:x.id,name:x.name,text:inviteText(x,pinOnce)}}
function memberInviteHTML(){
 if(!pendingMemberInvite)return '';
 return `<div class="card gold-bg"><h3>رسالة دعوة ${esc(pendingMemberInvite.name)} — تظهر مرة واحدة فقط</h3>
 <p class="note">انسخ الرسالة أو شاركها الآن مع العضو؛ فيها رابط كنيستك الخاص ورقم تعريفه ورمزه الشخصي وشرح التطبيق وتعليمات فتحه من Chrome وتثبيته وتفعيل الإشعارات. لن تظهر مجددًا بعد إغلاقها.</p>
 <textarea id="pendingMemberInviteText" rows="16" readonly>${esc(pendingMemberInvite.text)}</textarea>
 <div class="row"><button class="primary" id="copyMemberInviteBtn">نسخ رسالة الدعوة</button><button id="shareMemberInviteBtn">مشاركة الرسالة</button><button class="danger small" id="closeMemberInviteBtn">أغلقها نهائيًا</button></div></div>`;
}
function bindMemberInvite(){
 const copy=document.getElementById('copyMemberInviteBtn');
 if(copy)copy.onclick=()=>{if(pendingMemberInvite)copyText(pendingMemberInvite.text,'نُسخت رسالة الدعوة، الصقها وأرسلها إلى '+pendingMemberInvite.name+' الآن؛ لن تظهر مجددًا.')};
 const share=document.getElementById('shareMemberInviteBtn');
 if(share)share.onclick=async()=>{
  if(!pendingMemberInvite)return;
  if(navigator.share){try{await navigator.share({title:'دعوة إلى تطبيق عند قدمي يسوع',text:pendingMemberInvite.text});return}catch(e){if(e&&e.name==='AbortError')return}}
  copyText(pendingMemberInvite.text,'نُسخت رسالة الدعوة، الصقها وأرسلها إلى '+pendingMemberInvite.name+' الآن؛ لن تظهر مجددًا.');
 };
 const close=document.getElementById('closeMemberInviteBtn');
 if(close)close.onclick=()=>{pendingMemberInvite=null;render();toast('أُغلقت رسالة الدعوة نهائيًا؛ رمز العضو لا يظهر بعد الآن.')};
}
function searchBoxHTML(){return `<label>بحث بالاسم<input id="searchInput" placeholder="اكتب اسم العضو…" autocomplete="off"></label>`}
let notifyMemberId=null;
function membersHTML(){
 return `<h2>الأعضاء (${db.members.length})</h2>${memberInviteHTML()}<p class="note"><span class="presence online"><span class="dot"></span>متصل الآن: ${onlineCount()}</span></p>
 ${db.pastor?`<div class="card"><div class="row"><b>${esc(db.pastor.name)}</b><span class="badge gold">الصفة: راعٍ</span></div><div class="sub">${presenceHTML(db.pastor)}</div><div class="sub">رقم التعريف: ${esc(db.pastor.code)}</div></div>`:''}
 ${db.members.length>5?searchBoxHTML():''}
 <button class="primary" id="addMember">إضافة عضو خادم</button><p class="note">تقدر تضيف أعضاء خادمين فقط؛ صفة الراعي من الأخ صموئيل سمعان وحده، ورمزك تغيّره بنفسك من الإعدادات. رموز الأعضاء لا تظهر بعد تعيينها؛ عند إضافة عضو أو الضغط على «دعوة برمز جديد» بجانب اسمه تظهر هنا رسالة دعوة جاهزة مرة واحدة فيها رابط كنيستك الخاص ورقم تعريفه ورمزه وشرح التطبيق وتعليمات Chrome والتثبيت والإشعارات، لتنسخها أو تشاركها معه.</p>
 ${db.members.map(x=>`<div class="card searchable" data-name="${esc(x.name)}"><div class="row"><b>${esc(x.name)}</b><span>${roleBadge(x)} <span class="badge ${x.joinedAt?'green':'gray'}">${x.joinedAt?'منضم':'لم ينضم بعد'}</span></span></div>
 <div class="sub">${presenceHTML(x)}</div>
 <div class="sub">رقم التعريف: ${esc(x.code)} · الرمز: لا يظهر بعد تعيينه</div>
 <div class="sub">الخدمات: ${x.services.length?x.services.map(esc).join('، '):'—'}</div>
 <div class="row"><button class="small" data-notify-member="${x.id}">إرسال إشعار</button><button class="small" data-invite="${x.id}">دعوة برمز جديد</button><button class="small" data-edit="${x.id}">تعديل</button><button class="danger small" data-del="${x.id}" aria-label="حذف ${esc(x.name)}">حذف</button></div>${notifyMemberId===x.id?`<div class="replyBox"><input id="notifyText-${esc(x.id)}" maxlength="500" placeholder="نص الإشعار إلى ${esc(x.name)}…"><button class="small primary" data-send-member-notif="${esc(x.id)}">إرسال</button><button class="small" data-cancel-member-notif="1">إلغاء</button></div><p class="note">إشعار خاص لا يراه إلا أنت و${esc(x.name)}، ويقدر يردّ عليه وردّه يظهر لك فقط.</p>`:' '}</div>`).join('')||'<p class="empty">لا أعضاء بعد.</p>'}`;
}
function memberFormHTML(id){
 const x=id?db.members.find(m=>m.id===id):null;
 if(id&&!x)return `${backBtn()}<p class="empty">هذا العضو لم يعد موجودًا.</p>`;
 const preset=stack[stack.length-1].presetService;
 return `${backBtn()}<h2>${x?'تعديل عضو خادم':'إضافة عضو خادم'}</h2>
 <p class="note">الصفة: عضو خادم — يدخل من بوابة العضو. لا يقدر الراعي إعطاء صفة راعٍ لغيره؛ ذلك من الأخ صموئيل سمعان وحده. الرمز يُجزَّأ فورًا ولا يظهر بعد الحفظ إلا مرة واحدة في رسالة الدعوة.</p>
 <label>الاسم<input id="mName" maxlength="60" value="${x?esc(x.name):''}"></label>
 <label>رقم التعريف<input id="mCode" inputmode="numeric" maxlength="20" value="${x?esc(x.code):''}"></label>
 <label>${x?'رمز شخصي جديد (اتركه فارغًا للإبقاء على رمزه الحالي)':'الرمز الشخصي'}<input id="mPin" type="password" maxlength="30" autocomplete="new-password" placeholder="${x?'فارغ = بلا تغيير':''}"></label>
 <h3>الخدمات</h3>
 ${servicesList().map(s=>`<label class="check"><input type="checkbox" class="mSvc" value="${esc(s)}" ${(x&&x.services.includes(s))||s===preset?'checked':''}> ${esc(s)}</label>`).join('')}
 <p class="err" id="formErr" role="alert"></p><button class="primary" id="saveMember">حفظ</button>`;
}
function joinedHTML(){
 const joined=db.members.filter(x=>x.joinedAt),notYet=db.members.filter(x=>!x.joinedAt);
 const today=new Date();const todayStr=today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0')+'-'+String(today.getDate()).padStart(2,'0');
 const card=x=>{
  const duties=dutyResponsesOf(x.id).filter(d=>d.date>=todayStr);
  return `<div class="card searchable" data-name="${esc(x.name)}"><div class="row"><b>${esc(x.name)}</b><span>${roleBadge(x)} <span class="badge ${x.joinedAt?'green':'gray'}">${x.joinedAt?'منضم':'لم ينضم بعد'}</span></span></div>
  <div class="sub">${presenceHTML(x)}</div>
  <div class="sub">رقم التعريف: ${esc(x.code)}</div>
  <div class="sub">أول دخول: ${fmtDate(x.joinedAt)} · آخر دخول: ${fmtDate(x.lastLogin)}</div>
  <div class="sub">الخدمات: ${x.services.length?x.services.map(esc).join('، '):'—'}</div>
  ${duties.length?`<div class="sub"><b>مناسباته القادمة وردوده:</b>${duties.map(d=>`<div class="row"><span>${dateLabel(d.date)} — ${esc(d.role)}</span>${respBadge(d.resp)}</div>`).join('')}</div>`:''}
  </div>`;
 };
 return `<h2>المنضمون</h2>
 <div class="stats"><div class="card stat"><b>${db.members.length}</b><span>مسجّل</span></div>
 <div class="card stat"><b>${joined.length}</b><span>انضم ودخل</span></div>
 <div class="card stat"><b>${notYet.length}</b><span>لم ينضم بعد</span></div>
 <div class="card stat"><b>${onlineCount()}</b><span>متصل الآن</span></div></div>
 ${db.members.length>5?searchBoxHTML():''}
 <h3>انضموا فعليًا (${joined.length})</h3>${joined.map(card).join('')||'<p class="empty">لا أحد بعد.</p>'}
 <h3>مسجّلون ولم ينضموا بعد (${notYet.length})</h3>${notYet.map(card).join('')||'<p class="empty">الكل انضم.</p>'}`;
}
function settingsHTML(){
 const m=me();
 const standalone=window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches;
 return `<h2>الإعدادات</h2><div class="card"><b>${esc(m.name)}</b><div class="sub">الصفة: ${isPastor()?'راعٍ':'عضو'} · رقم التعريف: ${esc(m.code)}</div>
 ${!isPastor()?`<div class="sub">خدماتي: ${m.services.length?m.services.map(esc).join('، '):'—'}</div>`:''}
 <div class="sub">${presenceHTML(m)}</div></div>
 ${pushSettingsHTML()}
 ${isPastor()?`<div class="card"><h3>بيانات الكنيسة (للراعي)</h3>
 <div class="sub">البلد: ${esc(db.settings.country||'—')} · المدينة: ${esc(db.settings.city||'—')}</div>
 <div class="sub">الكنيسة: ${esc(churchName())}</div>
 <div class="sub">رمز الكنيسة للأعضاء: ${esc(churchCtx?churchCtx.churchCode:'')}</div>
 <div class="sub">رابط كنيستك الخاص: <span dir="ltr">${esc(currentChurchLink())}</span></div>
 <p class="note">شارك رابط كنيستك فقط مع أعضاء فريق خدمتك، لا الرابط العام؛ فهو يفتح على اسم كنيستك وحدها.</p>
 <div class="row"><button class="small" id="shareChurchLinkBtn">مشاركة رابط الكنيسة</button><button class="small" id="copyChurchLinkBtn">نسخ رابط الكنيسة</button></div>
 <p class="note">بيانات الكنيسة الوصفية يحددها الأخ صموئيل سمعان عند تفعيلها، ولا تُغيَّر من هنا؛ لكن بيانات كنيستك الداخلية مغلقة عليه بعد التسليم، ورمزك تغيّره بنفسك من قسم «تغيير الرمز الشخصي» أدناه فلا يقدر رؤيته ولا إعادة ضبطه. لطلب تعديل البيانات الوصفية أو تطبيق لكنيسة أخرى تواصل معه من قسم «تواصل معنا».</p>
 <button class="primary" id="exportPdfBtn">تصدير الخدمات والخدام PDF</button></div>`:''}
 ${themeHTML()}
 <div class="card"><h3>تغيير الرمز الشخصي</h3>
 <label>الرمز الحالي<input id="curPin" type="password" maxlength="30" autocomplete="current-password"></label>
 <label>الرمز الجديد<input id="newPin" type="password" maxlength="30" autocomplete="new-password"></label>
 <p class="err" id="pinErr" role="alert"></p>
 <button class="primary" id="changePinBtn">تغيير الرمز</button></div>
 ${standalone?'<p class="note">التطبيق مثبّت على هذا الجهاز.</p>':`<button class="primary" id="installBtn">تثبيت التطبيق على الشاشة الرئيسية</button><p class="note" id="installNote"></p>`}
 <p class="note">جلستك تبقى مسجلة على هذا الجهاز عند إعادة فتح التطبيق، ولا تنتهي إلا بهذا الزر.</p><button class="danger" id="logoutBtn">تسجيل خروج</button>`;
}
function servicesPdfHTML(){
 const rows=db.services.map(svc=>{
  const list=db.members.filter(x=>x.services.includes(svc.name));
  return `<tr><td>${esc(svc.name)}</td><td>${list.length}</td><td>${list.map(x=>esc(x.name)).join('، ')||'—'}</td></tr>`;
 }).join('');
 return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>خدمات وخدام ${esc(churchName())}</title>
 <style>body{font-family:system-ui,Tahoma,sans-serif;color:#16233a;margin:32px}h1{text-align:center}table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:10px;text-align:right}th{background:#0b2440;color:#fff}.sub{text-align:center;color:#555}</style></head>
 <body><h1>عند قدمي يسوع</h1><p class="sub">${esc(churchName())}${churchPlace()?' — '+esc(churchPlace()):''}</p>
 <p class="sub">الراعي: ${esc(db.pastor?db.pastor.name:'')} · ${versionStamp()}</p>
 <h2>الخدمات والخدام</h2><table><thead><tr><th>الخدمة</th><th>العدد</th><th>الخدام</th></tr></thead><tbody>${rows}</tbody></table>
 <p class="sub">طلب التطبيق يتم من الأخ صموئيل سمعان — ${FOUNDER_PHONE}</p></body></html>`;
}
function exportServicesPDF(){
 if(!isPastor())return;
 const w=window.open('','_blank');
 if(!w){toast('حجب المتصفح نافذة التصدير. اسمح بالنوافذ المنبثقة لهذا الموقع وحاول مجددًا.','err');return}
 w.document.open();w.document.write(servicesPdfHTML());w.document.close();
 w.focus();setTimeout(()=>{try{w.print()}catch(e){}},400);
 toast('فُتحت صفحة الخدمات والخدام؛ اختر «حفظ كـ PDF» من الطباعة.');
}
async function renameService(svc,newName,btn){
 newName=(newName||'').trim();
 if(!newName){toast('اكتب اسم الخدمة أولًا.','err');return false}
 await syncFromRemote();
 const curSvc=db.services.find(x=>x.id===svc.id);
 if(!curSvc){toast('هذه الخدمة لم تعد موجودة.','warn');render();return false}
 if(db.services.some(x=>x.id!==svc.id&&x.name===newName)){toast('يوجد خدمة بهذا الاسم من قبل.','err');render(true);return false}
 const oldName=curSvc.name;
 if(oldName===newName){toast('الاسم كما هو، لا تغيير.');return true}
 curSvc.name=newName;curSvc._u=nowISO();
 if(!db.settings.roleServices)db.settings.roleServices={};
 ROLES.forEach(role=>{if(roleServiceName(role)===oldName)db.settings.roleServices[role]=newName});
 db.settings._u=nowISO();
 db.members.forEach(m=>{if(m.services.includes(oldName)){m.services=m.services.map(s=>s===oldName?newName:s);m._u=nowISO()}});
 db.notifications.forEach(n=>{if(n.target===oldName){n.target=newName;n._u=nowISO()}});
 await saveAndReport(btn,'تم تعديل اسم الخدمة إلى «'+newName+'».');
 return true;
}
async function deleteService(svc,btn){
 await syncFromRemote();
 const curSvc=db.services.find(x=>x.id===svc.id);
 if(!curSvc){toast('هذه الخدمة لم تعد موجودة.','warn');render();return false}
 if(!confirm('حذف خدمة «'+curSvc.name+'»؟ سيُزال أعضاؤها منها، وتبقى الإشعارات القديمة محفوظة.'))return false;
 db.services=db.services.filter(x=>x.id!==svc.id);
 db.deletedServices.push({id:svc.id,at:nowISO()});
 db.members.forEach(m=>{if(m.services.includes(curSvc.name)){m.services=m.services.filter(s=>s!==curSvc.name);m._u=nowISO()}});
 await saveAndReport(btn,'تم حذف الخدمة.');
 return true;
}
function bind(cur){
 document.querySelectorAll('[data-go-push-settings]').forEach(el=>el.onclick=()=>{
  goTab('settings');
  setTimeout(()=>{const k=document.getElementById('pushRestKey-settings');if(k){k.scrollIntoView({block:'center'});k.focus()}},60);
 });
 const b=document.getElementById('backBtn');if(b)b.onclick=back;
 document.querySelectorAll('[data-service]').forEach(el=>el.onclick=()=>nav('service',{name:el.dataset.service}));
 const addSvcBtn=document.getElementById('addServiceBtn');
 if(addSvcBtn)addSvcBtn.onclick=()=>guard('addService',addSvcBtn,async()=>{
  const name=document.getElementById('newServiceName').value.trim();
  if(!name){toast('اكتب اسم الخدمة أولًا.','err');return}
  await syncFromRemote();
  if(servicesList().includes(name)){toast('يوجد خدمة بهذا الاسم من قبل.','err');render(true);return}
  db.services.push({id:uid(),name:name,_u:nowISO()});
  await saveAndReport(addSvcBtn,'تمت إضافة خدمة «'+name+'».');render();
 });
 document.querySelectorAll('[data-edit-service]').forEach(el=>el.onclick=()=>{
  const svc=db.services.find(x=>x.id===el.dataset.editService);
  if(svc)nav('service',{name:svc.name});
 });
 document.querySelectorAll('[data-del-service]').forEach(el=>el.onclick=()=>guard('delSvc'+el.dataset.delService,el,async()=>{
  const svc=db.services.find(x=>x.id===el.dataset.delService);
  if(svc&&await deleteService(svc,el))render();
 }));
 const saveSvc=document.getElementById('saveServiceBtn');
 if(saveSvc)saveSvc.onclick=()=>guard('saveService',saveSvc,async()=>{
  const svc=db.services.find(x=>x.name===cur.name);
  if(!svc){toast('هذه الخدمة لم تعد موجودة.','warn');back();return}
  const newName=document.getElementById('editServiceName').value;
  if(await renameService(svc,newName,saveSvc)){stack[stack.length-1]={screen:'service',name:newName.trim()};render()}
 });
 const delSvc=document.getElementById('delServiceBtn');
 if(delSvc)delSvc.onclick=()=>guard('delService',delSvc,async()=>{
  const svc=db.services.find(x=>x.name===cur.name);
  if(svc&&await deleteService(svc,delSvc))back();
 });
 const search=document.getElementById('searchInput');
 if(search){
  const applySearch=()=>{
   const q=search.value.trim();
   document.querySelectorAll('.searchable').forEach(card=>{card.style.display=(!q||card.dataset.name.includes(q))?'':'none'});
  };
  search.oninput=applySearch;applySearch();
 }
 bindMemberInvite();
 const add=document.getElementById('addMember');if(add)add.onclick=()=>nav('memberForm',{});
 const addSvc=document.getElementById('addToService');if(addSvc)addSvc.onclick=()=>nav('memberForm',{presetService:cur.name});
 document.querySelectorAll('[data-invite]').forEach(el=>el.onclick=()=>guard('invite'+el.dataset.invite,el,async()=>{
  const x=db.members.find(m=>m.id===el.dataset.invite);
  if(!x)return;
  if(!confirm('الرمز الحالي لـ«'+x.name+'» مجزّأ ولا يمكن عرضه. توليد رمز جديد له؟ سيتوقف رمزه القديم، وتظهر رسالة دعوته بالرمز الجديد مرة واحدة داخل التطبيق.'))return;
  await syncFromRemote();
  const x2=db.members.find(m=>m.id===el.dataset.invite);
  if(!x2){toast('هذا العضو لم يعد موجودًا.','err');render();return}
  const pinOnce=generatePin();
  const cred=await makePinCredential(pinOnce);
  x2.pinHash=cred.pinHash;x2.pinSalt=cred.pinSalt;delete x2.pin;x2._u=nowISO();
  const ok=await save();
  showMemberInvite(x2,pinOnce);
  if(!ok)toast('الرمز الجديد حُفظ على الجهاز وستتم مزامنته عند عودة الاتصال.','warn');
  render(true);
 }));
 document.querySelectorAll('[data-edit]').forEach(el=>el.onclick=()=>nav('memberForm',{id:el.dataset.edit}));
 document.querySelectorAll('[data-del]').forEach(el=>el.onclick=()=>guard('del'+el.dataset.del,el,async()=>{
  const target=db.members.find(x=>x.id===el.dataset.del);
  if(!target){render();return}
  if(db.session&&db.session.id===target.id){toast('لا تقدر حذف نفسك. اطلب من راعٍ آخر حذفك.','err');return}
  if(!confirm('حذف «'+target.name+'»؟ سيُحذف من الخدمات والمناسبات.'))return;
  await syncFromRemote();
  db.members=db.members.filter(x=>x.id!==el.dataset.del);
  db.deletedMembers.push({id:el.dataset.del,at:nowISO()});
  Object.values(db.schedule.months).flat().forEach(r=>{
   ROLES.forEach(role=>{if(r.assignments[role]===el.dataset.del){r.assignments[role]='';if(r.responses)delete r.responses[role];r._u=nowISO()}});
  });
  await saveAndReport(el,'تم حذف العضو.');render();
 }));
 const saveM=document.getElementById('saveMember');
 if(saveM)saveM.onclick=()=>guard('saveMember',saveM,async()=>{
  const name=document.getElementById('mName').value.trim(),code=document.getElementById('mCode').value.trim(),pin=document.getElementById('mPin').value.trim();
  const personRole='member'; // أعضاء خادمون فقط
  const services=Array.from(document.querySelectorAll('.mSvc:checked')).map(c=>c.value);
  const err=document.getElementById('formErr');
  if(!name||!code||(!cur.id&&!pin)){err.textContent=cur.id?'املأ الاسم ورقم التعريف.':'املأ الاسم ورقم التعريف والرمز.';toast(err.textContent,'err');return}
  if(pin&&pin.length<4){err.textContent='رمز العضو قصير، اختر 4 خانات على الأقل.';toast('رمز العضو قصير، اختر 4 خانات على الأقل.','err');return}
  await syncFromRemote();
  const dup=db.members.find(x=>x.code===code&&x.id!==cur.id)||(db.pastor&&db.pastor.code===code);
  if(dup){render(true);const e2=document.getElementById('formErr');if(e2)e2.textContent='رقم التعريف مستعمل من قبل.';toast('رقم التعريف مستعمل من قبل.','err');return}
  const pinCred=pin?await makePinCredential(pin):null; // يُجزَّأ فورًا
  let memberId=cur.id;
  if(cur.id){
   const x=db.members.find(m=>m.id===cur.id);
   if(!x){toast('هذا الشخص لم يعد موجودًا.','err');back();return}
   Object.assign(x,{name:name,code:code,role:personRole,services:services,_u:nowISO()});
   delete x.pin;
   if(pinCred){x.pinHash=pinCred.pinHash;x.pinSalt=pinCred.pinSalt}
  }else{
   memberId=uid();
   db.members.push({id:memberId,name:name,code:code,pinHash:pinCred.pinHash,pinSalt:pinCred.pinSalt,role:personRole,services:services,joinedAt:null,lastLogin:null,lastSeen:null,presenceAt:null,notifSeenAt:null,_u:nowISO()});
  }
  if(pin){const person=db.members.find(m=>m.id===memberId);if(person)showMemberInvite(person,pin)} // بالذاكرة فقط، لبطاقة دعوة واحدة
  await saveAndReport(saveM,cur.id
   ?(pin?'تم حفظ تعديل العضو وتعيين رمزه الجديد؛ انسخ رسالة دعوته الظاهرة الآن فالرمز يظهر مرة واحدة.':'تم حفظ تعديل العضو بلا تغيير رمزه.')
   :'تمت إضافة العضو الخادم بنجاح، يدخل من بوابة العضو. انسخ رسالة دعوته الظاهرة الآن فالرمز يظهر مرة واحدة.');
  back();
 });
 const month=document.getElementById('monthInput');
 if(month)month.onchange=async()=>{
  if(!validMonth(month.value)){toast('اختر شهرًا صحيحًا.','err');render(true);return}
  viewMonth=month.value;monthRows(viewMonth);
  if(isPastor()){
   db.schedule.month=viewMonth;db.schedule._u=nowISO();
   await saveAndReport(null,'تم تغيير شهر المناسبات إلى '+monthLabel(viewMonth)+'.');
  }
  render();
 };
 document.querySelectorAll('select[data-row]').forEach(sel=>sel.onchange=()=>guard('duty'+sel.dataset.row+sel.dataset.role,null,async()=>{
  const monthKey=shownMonth();const rows=monthRows(monthKey);
  const row=rows[+sel.dataset.row];if(!row)return;
  const newId=sel.value;
  if(newId){
   const dupRole=ROLES.find(r=>r!==sel.dataset.role&&row.assignments[r]===newId);
   if(dupRole){
    toast(memberName(newId)+' معيّن أصلًا في '+dupRole+' في هذا الأحد، فلا يُكرَّر في خدمتين في اليوم نفسه.','err');
    render();return;
   }
  }
  await syncFromRemote();
  const row2=monthRows(monthKey)[+sel.dataset.row];
  row2.assignments[sel.dataset.role]=newId;
  if(row2.responses)delete row2.responses[sel.dataset.role];
  row2._u=nowISO();db.schedule._u=nowISO();
  await saveAndReport(null,newId?'تم حفظ تعيين المناسبة.':'تم إخلاء هذه المناسبة.');
  render(true);
 }));
 document.querySelectorAll('[data-duty]').forEach(el=>el.onclick=()=>guard('resp'+el.dataset.row+el.dataset.role,el,async()=>{
  const monthKey=shownMonth();
  const reasonEl=document.getElementById('reason-'+el.dataset.row+'-'+el.dataset.role);
  const reason=el.dataset.duty==='apologized'?(reasonEl?reasonEl.value.trim():''):'';
  await syncFromRemote();
  const row=monthRows(monthKey)[+el.dataset.row];
  if(!row||row.assignments[el.dataset.role]!==db.session.id){
   toast('هذه المناسبة لم تعد معيّنة لك.','warn');render();return;
  }
  if(!row.responses)row.responses={};
  const dutyAt=nowISO();
  row.responses[el.dataset.role]={memberId:db.session.id,status:el.dataset.duty,reason:reason,at:dutyAt};
  row._u=dutyAt;
  const dutyMember=me();
  const dutyReq=queuePushRequest('duty-response',{sourceId:monthKey+'-'+row.date+'-'+el.dataset.role+'-'+db.session.id+'-'+dutyAt,
   dutyMonth:monthKey,dutyDate:row.date,dutyRole:el.dataset.role,
   fromMemberId:db.session.id,fromName:dutyMember?dutyMember.name:'',
   text:'ردّ '+(dutyMember?dutyMember.name:'عضو')+' على مناسبة '+dateLabel(row.date)+' ('+el.dataset.role+'): '+(el.dataset.duty==='confirmed'?'تأكيد الحضور ✓':'اعتذار'+(reason?' — '+reason:''))});
  await saveAndReport(el,el.dataset.duty==='confirmed'?'تم تأكيد حضورك، وصل الرد إلى الراعي.':'تم إرسال اعتذارك إلى الراعي.');
  const dutyRelay=await notifyPastorOfMemberAction(dutyReq);
  if(!dutyRelay.ok)toast('حُفظ ردّك، وإشعار الراعي الفوري منتظر وسيُعاد تلقائيًا'+(dutyRelay.notDeployed?' بعد نشر الوسيط الخادمي':'')+'.','warn');
  render(true);
 }));
 document.querySelectorAll('[data-notify-member]').forEach(el=>el.onclick=()=>{notifyMemberId=el.dataset.notifyMember;render(true);const i=document.getElementById('notifyText-'+notifyMemberId);if(i)i.focus()});
 document.querySelectorAll('[data-cancel-member-notif]').forEach(el=>el.onclick=()=>{notifyMemberId=null;render(true)});
 document.querySelectorAll('[data-send-member-notif]').forEach(el=>el.onclick=()=>guard('sendMemberNotif'+el.dataset.sendMemberNotif,el,async()=>{
  const input=document.getElementById('notifyText-'+el.dataset.sendMemberNotif);
  const text=input?input.value.trim():'';
  if(!text){toast('اكتب نص الإشعار أولًا.','err');if(input)input.focus();return}
  await syncFromRemote();
  const person=db.members.find(x=>x.id===el.dataset.sendMemberNotif);
  if(!person){toast('هذا العضو لم يعد موجودًا.','err');notifyMemberId=null;render(true);return}
  const nowN=nowISO();const notifId=uid();
  db.notifications.push({id:notifId,target:'شخص محدد',targetPersonId:person.id,text:text,at:nowN,_u:nowN,replies:[]});
  const notifReq=queuePushRequest('pastor-notification',{sourceId:notifId,notificationId:notifId,text:text});
  notifyMemberId=null;
  await saveAndReport(el,'تم إرسال الإشعار إلى '+person.name+' بنجاح.');
  const pushRes=await deliverPushRequest(notifReq,'للشخص المحدد');
  toast(lastPushResult.text,pushRes.ok?'ok':'warn');
  render();
 }));
 const send=document.getElementById('sendNotif');
 if(send)send.onclick=()=>guard('sendNotif',send,async()=>{
  const text=document.getElementById('nText').value.trim();
  const target=notifTargetValue('nTarget');
  const nerr=document.getElementById('notifErr');
  if(!text){if(nerr)nerr.textContent='اكتب نص الإشعار أولًا.';toast('اكتب نص الإشعار أولًا.','err');return}
  await syncFromRemote();
  let targetPersonId=null,personCode=null;
  if(target.startsWith('person:')){
   targetPersonId=target.slice(7);
   const person=db.members.find(x=>x.id===targetPersonId);
   if(!person){toast('هذا الشخص لم يعد موجودًا.','err');render(true);return}
   personCode=person.code;
  }
  const nowN=nowISO();
  const notifId=uid();
  db.notifications.push({id:notifId,target:targetPersonId?'شخص محدد':target,targetPersonId:targetPersonId,text:text,at:nowN,_u:nowN,replies:[]});
  const notifReq=queuePushRequest('pastor-notification',{sourceId:notifId,notificationId:notifId,text:text});
  await saveAndReport(send,targetPersonId?'تم إرسال الإشعار الخاص بنجاح.':'تم إرسال الإشعار بنجاح.');
  const destLabel=targetPersonId?'للشخص المحدد':target==='الكل'?'للكل':'لخدمة «'+target+'»';
  const pushRes=await deliverPushRequest(notifReq,destLabel);
  toast(lastPushResult.text,pushRes.ok?'ok':'warn');
  render();
 });
 document.querySelectorAll('[data-reply]').forEach(el=>el.onclick=()=>guard('reply'+el.dataset.reply,el,async()=>{
  const input=document.getElementById('reply-'+el.dataset.reply);
  const text=input?input.value.trim():'';
  if(!text){toast('اكتب الرد أولًا.','err');if(input)input.focus();return}
  await syncFromRemote();
  const n=db.notifications.find(x=>x.id===el.dataset.reply);
  if(!n){toast('هذا الإشعار لم يعد موجودًا.','warn');render();return}
  const m=me();
  if(!n.replies)n.replies=[];
  const nowR=nowISO();const replyId=uid();
  n.replies.push({id:replyId,memberId:isPastor()?'pastor':db.session.id,name:isPastor()?m.name+' (الراعي)':m.name,text:text,at:nowR,_u:nowR});
  const pastorReq=isPastor()?null:queuePushRequest('member-reply',{sourceId:replyId,notificationId:n.id,
   fromMemberId:db.session.id,fromName:m.name,text:'ردّ '+m.name+': '+text});
  const replyReq=isPastor()?queuePushRequest('pastor-reply',{sourceId:replyId,notificationId:n.id,text:'ردّ الراعي: '+text}):null;
  await saveAndReport(el,'تم إرسال الرد بنجاح.');
  if(pastorReq){
   const relay=await notifyPastorOfMemberAction(pastorReq);
   toast(relay.ok?'وصل ردّك، وأُرسل إشعار فوري إلى الراعي ✓':'حُفظ ردّك، وإشعار الراعي الفوري منتظر وسيُعاد تلقائيًا'+(relay.notDeployed?' بعد نشر الوسيط الخادمي':'')+'.',relay.ok?'ok':'warn');
  }
  if(replyReq){
   const rDest=n.targetPersonId?'للشخص المحدد':n.target==='الكل'?'للكل':'لخدمة «'+n.target+'»';
   await deliverPushRequest(replyReq,'بردّ الراعي '+rDest);
   toast(lastPushResult.text,lastPushResult.ok?'ok':'warn');
  }
  render(true);
 }));
 document.querySelectorAll('[data-reply]').forEach(el=>{
  const input=document.getElementById('reply-'+el.dataset.reply);
  if(input)input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();el.click()}});
 });
 document.querySelectorAll('[data-del-notif]').forEach(el=>el.onclick=()=>guard('delNotif'+el.dataset.delNotif,el,async()=>{
  if(!confirm('حذف هذا الإشعار وردوده؟'))return;
  await syncFromRemote();
  db.notifications=db.notifications.filter(n=>n.id!==el.dataset.delNotif);
  db.deletedNotifs.push({id:el.dataset.delNotif,at:nowISO()});removePendingPush(el.dataset.delNotif);
  if(!Array.isArray(db.deletedPushRequests))db.deletedPushRequests=[];
  (db.pushRequests||[]).filter(x=>x.notificationId===el.dataset.delNotif&&x.status!=='sent')
   .forEach(x=>db.deletedPushRequests.push({id:x.id,at:nowISO()}));
  db.pushRequests=(db.pushRequests||[]).filter(x=>x.notificationId!==el.dataset.delNotif||x.status==='sent');
  if(editNotifId===el.dataset.delNotif)editNotifId=null;
  await saveAndReport(el,'تم حذف الإشعار.');render();
 }));
 document.querySelectorAll('[data-edit-notif]').forEach(el=>el.onclick=()=>{editNotifId=el.dataset.editNotif;render(true)});
 document.querySelectorAll('[data-cancel-notif]').forEach(el=>el.onclick=()=>{editNotifId=null;render(true)});
 document.querySelectorAll('[data-save-notif]').forEach(el=>el.onclick=()=>guard('saveNotif'+el.dataset.saveNotif,el,async()=>{
  const id=el.dataset.saveNotif;
  const text=document.getElementById('editText-'+id).value.trim();
  const target=notifTargetValue('editTarget-'+id);
  if(!text){toast('اكتب نص الإشعار أولًا.','err');return}
  await syncFromRemote();
  const n=db.notifications.find(x=>x.id===id);
  if(!n){toast('هذا الإشعار لم يعد موجودًا.','warn');editNotifId=null;render();return}
  n.text=text;
  if(target.startsWith('person:')){n.targetPersonId=target.slice(7);n.target='شخص محدد'}
  else{n.targetPersonId=null;n.target=target}
  n._u=nowISO();editNotifId=null;
  const pend=getPendingPush().find(x=>x.id===id);
  if(pend){const pp=n.targetPersonId?db.members.find(x=>x.id===n.targetPersonId):null;queuePendingPush({id:id,target:n.targetPersonId?'person:'+n.targetPersonId:n.target,text:n.text,personCode:pp?pp.code:null,destLabel:n.targetPersonId?'للشخص المحدد':n.target==='الكل'?'للكل':'لخدمة «'+n.target+'»'})}
  await saveAndReport(el,'تم تعديل الإشعار.');render(true);
 }));
 document.querySelectorAll('[data-edit-reply]').forEach(el=>el.onclick=()=>{editReplyId=el.dataset.editReply;render(true)});
 document.querySelectorAll('[data-cancel-reply]').forEach(el=>el.onclick=()=>{editReplyId=null;render(true)});
 document.querySelectorAll('[data-save-reply]').forEach(el=>el.onclick=()=>guard('saveReply'+el.dataset.saveReply,el,async()=>{
  const[nid,rid]=el.dataset.saveReply.split(':');
  const text=document.getElementById('editReplyText-'+rid).value.trim();
  if(!text){toast('اكتب نص الرد أولًا.','err');return}
  await syncFromRemote();
  const n=db.notifications.find(x=>x.id===nid);
  const r=n&&(n.replies||[]).find(x=>x.id===rid);
  if(!r){toast('هذا الرد لم يعد موجودًا.','warn');editReplyId=null;render();return}
  if(!isPastor()&&r.memberId!==db.session.id){toast('لا تقدر تعديل رد غيرك.','err');return}
  r.text=text;r._u=nowISO();editReplyId=null;
  await saveAndReport(el,'تم تعديل الرد.');render(true);
 }));
 document.querySelectorAll('[data-del-reply]').forEach(el=>el.onclick=()=>guard('delReply'+el.dataset.delReply,el,async()=>{
  const[nid,rid]=el.dataset.delReply.split(':');
  if(!confirm('حذف هذا الرد؟'))return;
  await syncFromRemote();
  const n=db.notifications.find(x=>x.id===nid);
  const r=n&&(n.replies||[]).find(x=>x.id===rid);
  if(!r){toast('هذا الرد لم يعد موجودًا.','warn');render();return}
  if(!isPastor()&&r.memberId!==db.session.id){toast('لا تقدر حذف رد غيرك.','err');return}
  n.replies=n.replies.filter(x=>x.id!==rid);
  db.deletedReplies.push({id:rid,at:nowISO()});
  db.pushRequests=(db.pushRequests||[]).filter(x=>x.sourceId!==rid);
  if(!Array.isArray(db.deletedPushRequests))db.deletedPushRequests=[];
  db.deletedPushRequests.push({id:'member-reply-'+rid,at:nowISO()});
  db.deletedPushRequests.push({id:'pastor-reply-'+rid,at:nowISO()});
  if(editReplyId===rid)editReplyId=null;
  await saveAndReport(el,'تم حذف الرد.');render(true);
 }));

 const galleryFileEl=document.getElementById('galleryFile');
 if(galleryFileEl){
  const onGalleryFile=()=>{
   const f=galleryFileEl.files&&galleryFileEl.files[0];
   if(!f)return;
   pendingGalleryFile=f;
   if(pendingGalleryPreview)URL.revokeObjectURL(pendingGalleryPreview);
   try{pendingGalleryPreview=URL.createObjectURL(f)}catch(e){pendingGalleryPreview=''}
   const chosen=document.getElementById('galleryChosen');
   if(chosen)chosen.innerHTML='<p class="note">الصورة المختارة: '+esc(f.name)+' ✓ جاهزة للرفع.</p>'+(pendingGalleryPreview?'<img src="'+pendingGalleryPreview+'" alt="معاينة الصورة المختارة" style="max-width:100%;max-height:220px;border-radius:12px;display:block;margin:6px 0">':'')+'<button class="small" id="clearGalleryFileBtn" type="button">إلغاء اختيار الصورة</button>';
   const clr=document.getElementById('clearGalleryFileBtn');
   if(clr)clr.onclick=()=>{pendingGalleryFile=null;if(pendingGalleryPreview)URL.revokeObjectURL(pendingGalleryPreview);pendingGalleryPreview='';render(true)};
  };
  galleryFileEl.addEventListener('change',onGalleryFile);
  galleryFileEl.addEventListener('input',onGalleryFile);
 }
 const clearGalleryFile=document.getElementById('clearGalleryFileBtn');
 if(clearGalleryFile)clearGalleryFile.onclick=()=>{pendingGalleryFile=null;if(pendingGalleryPreview)URL.revokeObjectURL(pendingGalleryPreview);pendingGalleryPreview='';render(true)};
 const addGallery=document.getElementById('addGalleryBtn');
 if(addGallery)addGallery.onclick=()=>guard('addGallery',addGallery,async()=>{
  if(!isPastor()){toast('الرفع للراعي فقط.','err');return}
  const title=document.getElementById('galleryTitle').value.trim();
  const fileEl=document.getElementById('galleryFile');
  const file=pendingGalleryFile||(fileEl&&fileEl.files&&fileEl.files[0]);
  const gerr=document.getElementById('galleryErr');
  const fail=msg=>{if(gerr)gerr.textContent=msg;toast(msg,'err')};
  if(!title){fail('اكتب عنوان الصورة أولًا.');return}
  if(!file){fail('اختر صورة من الجهاز أولًا.');return}
  toast('جارٍ ضغط الصورة ورفعها…');
  let dataUrl;
  try{dataUrl=await compressImageFile(file)}catch(e){fail(e.message||'تعذّرت قراءة الصورة.');return}
  await syncFromRemote();
  const problem=validateGalleryAdd(title,dataUrl);
  if(problem){render(true);const e2=document.getElementById('galleryErr');if(e2)e2.textContent=problem;toast(problem,'err');return}
  const nowG=nowISO();
  db.gallery.push({id:uid(),title:title,dataUrl:dataUrl,at:nowG,_u:nowG});
  await saveAndReport(addGallery,'تم رفع الصورة، صارت ظاهرة للكل.');
  pendingGalleryFile=null;if(pendingGalleryPreview)URL.revokeObjectURL(pendingGalleryPreview);pendingGalleryPreview='';
  render();
 });
 document.querySelectorAll('[data-save-gallery]').forEach(el=>el.onclick=()=>guard('saveGallery'+el.dataset.saveGallery,el,async()=>{
  if(!isPastor())return;
  const title=document.getElementById('galleryTitle-'+el.dataset.saveGallery).value.trim();
  if(!title){toast('اكتب عنوان الصورة أولًا.','err');return}
  await syncFromRemote();
  const g=db.gallery.find(x=>x.id===el.dataset.saveGallery);
  if(!g){toast('هذه الصورة لم تعد موجودة.','warn');render();return}
  g.title=title;g._u=nowISO();
  await saveAndReport(el,'تم تعديل عنوان الصورة.');render(true);
 }));
 document.querySelectorAll('[data-del-gallery]').forEach(el=>el.onclick=()=>guard('delGallery'+el.dataset.delGallery,el,async()=>{
  if(!isPastor())return;
  const g=db.gallery.find(x=>x.id===el.dataset.delGallery);
  if(!confirm('حذف صورة «'+(g?g.title:'')+'»؟'))return;
  await syncFromRemote();
  db.gallery=db.gallery.filter(x=>x.id!==el.dataset.delGallery);
  db.deletedGallery.push({id:el.dataset.delGallery,at:nowISO()});
  await saveAndReport(el,'تم حذف الصورة.');render();
 }));
 const clearMonth=document.getElementById('clearMonthBtn');
 if(clearMonth)clearMonth.onclick=()=>guard('clearMonth',clearMonth,async()=>{
  const mk=shownMonth();
  if(!confirm('إخلاء كل مناسبات '+monthLabel(mk)+'؟'))return;
  await syncFromRemote();
  monthRows(mk).forEach(r=>{ROLES.forEach(role=>{r.assignments[role]=''});r.responses={};r._u=nowISO()});
  db.schedule._u=nowISO();
  await saveAndReport(clearMonth,'تم إخلاء مناسبات الشهر.');render(true);
 });
 const exportPdf=document.getElementById('exportPdfBtn');
 if(exportPdf)exportPdf.onclick=()=>exportServicesPDF();
 const copyChurchLink=document.getElementById('copyChurchLinkBtn');
 if(copyChurchLink)copyChurchLink.onclick=()=>copyText(currentChurchLink(),'نُسخ رابط كنيستك الخاص.');
 const shareChurchLink=document.getElementById('shareChurchLinkBtn');
 if(shareChurchLink)shareChurchLink.onclick=async()=>{
  const url=currentChurchLink();
  if(navigator.share){try{await navigator.share({title:'عند قدمي يسوع — '+churchName(),text:'تطبيق عند قدمي يسوع لخدمة '+churchName(),url:url});return}catch(e){if(e&&e.name==='AbortError')return}}
  await copyText(url,'نُسخ رابط كنيستك الخاص، الصقه وأرسله لأعضاء فريق خدمتك.');
 };
 bindTheme();
 const changePin=document.getElementById('changePinBtn');
 if(changePin)changePin.onclick=()=>guard('changePin',changePin,async()=>{
  const curPin=document.getElementById('curPin').value.trim(),newPin=document.getElementById('newPin').value.trim();
  const perr=document.getElementById('pinErr');
  if(newPin.length<4){perr.textContent='الرمز الجديد قصير، اختر 4 خانات على الأقل.';toast('الرمز الجديد قصير.','err');return}
  await syncFromRemote();
  const m2=me();if(!m2){render();return}
  if(!(await verifyPersonPin(m2,curPin))||!sessionCred||curPin!==sessionCred.pin){
   render(true);const e2=document.getElementById('pinErr');if(e2)e2.textContent='الرمز الحالي غير صحيح.';
   toast('الرمز الحالي غير صحيح.','err');return;
  }
  const oldCred={code:sessionCred.code,pin:curPin,role:sessionCred.role};
  const cred=await makePinCredential(newPin);
  delete m2.pin;m2.pinHash=cred.pinHash;m2.pinSalt=cred.pinSalt;m2._u=nowISO();
  persist();
  const ok=await save(false,oldCred); // الكتابة باعتماد الرمز الحالي، والبيانات بالرمز الجديد مجزّأ
  if(ok&&sessionCred){sessionCred.pin=newPin;saveSessionCred()}
  toast(ok?'تم تغيير الرمز بنجاح. ادخل به من الآن.':'حُفظ الرمز الجديد على الجهاز وستتم مزامنته عند عودة الاتصال؛ ادخل به بعدها.',ok?'ok':'warn');
  render();
 });
 const inst=document.getElementById('installBtn');
 if(inst)inst.onclick=async()=>{
  if(installPrompt){installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;render(true)}
  else document.getElementById('installNote').textContent='من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».';
 };
 const out=document.getElementById('logoutBtn');
 if(out)out.onclick=()=>guard('logout',out,async()=>{
  sessionGen++;
  const m=me();
  if(m){m.lastSeen=new Date(Date.now()-61000).toISOString();m.presenceAt=nowISO()}
  const wasSession=db.session;db.session=null;persist();
  // فك ربط هذا الجهاز برقم التعريف السابق حتى لا تصله إشعارات صاحبه بعد الخروج
  pushLinkState='';pushLinkError='';pushLinkSignature='';
  try{
   const OS=oneSignalInstance||await initOneSignal();
   if(OS&&OS.User&&OS.User.addTags){
    const clearTags={member_code:'',church_id:'',role:''};
    servicesList().forEach(svc=>{clearTags[serviceTag(svc)]='0'});
    await OS.User.addTags(clearTags); // لا تبقى وسوم كنيسة سابقة على هذا الجهاز بعد الخروج
   }
   if(OS&&OS.logout)await OS.logout();
  }catch(e){}
  authGate=null;authError='';stack=[{screen:'home'}];viewMonth=null;render();
  if(m&&wasSession)await save();
  sessionCred=null;
  closeChurch();render();
  toast('تم تسجيل الخروج.');
 });
}
/* ---------- الحضور والدورات ---------- */
let heartbeatBusy=false;
async function heartbeat(){
 if(!db.session||!me()||heartbeatBusy||pushPending||dirty)return;
 const gen=sessionGen;
 heartbeatBusy=true;
 try{
  const pulled=await pullRemote();
  if(gen!==sessionGen||!db.session)return;
  if(pulled.ok&&pulled.data)mergeInto(pulled.data);
  const m=me();if(!m)return;
  m.lastSeen=nowISO();m.presenceAt=m.lastSeen;persist();
  await save();
 }catch(e){/* الحضور غير حرج */}
 finally{heartbeatBusy=false}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){syncFromRemote();heartbeat()}});
window.addEventListener('online',()=>{syncFromRemote();retryPendingPush(false).then(()=>processSyncedPushRequests(true)).then(r=>{if(r&&r.sent)render(true)})});
async function initApp(){
 const appEl=document.getElementById('app');
 if(appEl)appEl.innerHTML='<div class="auth"><h1>عند قدمي يسوع</h1><p class="note">جارٍ تجهيز الحماية…</p></div>';
 // ترحيل أي رمز واضح محفوظ محليًا قبل أي حفظ أو مزامنة، وإغلاق الجلسات
 // القديمة: اعتماد الجلسة بالذاكرة فقط، فبعد إعادة التحميل يُدخل الرمز مجددًا.
 await migrateDbPins(db);
 db.session=null;sessionCred=null;founderSession=false;founderCred=null;
 persist();
 render();
 // استعادة الجلسة المحفوظة على الجهاز: لا دخول من جديد عند إعادة الفتح
 try{
  const savedFounder=JSON.parse(localStorage.getItem(FOUNDER_KEY)||'null');
  const savedSession=JSON.parse(localStorage.getItem(SESSION_KEY)||'null');
  if(savedSession&&savedSession.code&&savedSession.pin&&savedSession.churchId&&(!linkChurchSlug||savedSession.linkSlug===linkChurchSlug)){
   let meta=null;
   if(linkChurchSlug)meta=await resolveLinkChurch();
   if(!meta&&churchCtx&&String(churchCtx.churchId)===String(savedSession.churchId))
    meta={id:churchCtx.churchId,churchCode:churchCtx.churchCode,linkSlug:churchCtx.linkSlug,churchName:churchCtx.churchName,city:churchCtx.city,country:churchCtx.country,pastorName:churchCtx.pastorName,active:true};
   if(meta&&String(meta.id)===String(savedSession.churchId)){
    const opened=await openChurch(meta,{code:savedSession.code,pin:savedSession.pin},savedSession.role||'member');
    if(opened.ok){authGate=null;stack=[{screen:'home'}];render()}
    else if(opened.reason==='network'&&await tryOfflineLocalLogin(meta,savedSession.code,savedSession.pin,savedSession.role||'member')){authGate=null;stack=[{screen:'home'}];render()}
    else if(opened.reason==='bad-credentials'||opened.reason==='church-inactive')clearSessionCred();
   }
  }else if(savedFounder&&savedFounder.code&&savedFounder.pin&&!linkChurchSlug){
   const loaded=await loadRegistry({code:savedFounder.code,pin:savedFounder.pin});
   if(loaded.ok){founderCred={code:savedFounder.code,pin:savedFounder.pin};founderSession=true;authGate=null;render()}
   else if(loaded.reason==='bad-credentials')clearFounderCred();
  }
 }catch(e){/* تبقى بوابة الدخول إن تعذرت الاستعادة */}
 initAppUpdate();
 initOneSignalWithRetry(2).then(async OS=>{if(OS){refreshPushState(OS);if(pushState==='subscribed'&&me())await tagPushSubscription()}render(true)});
 if(linkChurchSlug){
  await resolveLinkChurch();
  if(!me()&&!founderSession)render(true);
 }else{
  await loadMeta({});
  if(!me()&&!founderSession)render(true);
 }
 setInterval(()=>{
  if(pushState!=='subscribed'&&'Notification' in window&&pushSupported()){const p=Notification.permission;if(p!==pushState){pushState=p;render(true)}}
  const cur=stack[stack.length-1];
  if(ROW_ID&&sessionCred&&me()&&cur.screen!=='memberForm')syncFromRemote();
  // إن غيّر الراعي خدماتي أو رقمي، يُحدَّث الربط والوسوم تلقائيًا
  if(pushState==='subscribed'&&me())tagPushSubscription().then(r=>{if(r&&r.ok&&!r.cached)render(true)});
 },15000);
 setInterval(heartbeat,20000);
}
initApp();
