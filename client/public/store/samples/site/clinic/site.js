{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],root=document.documentElement;
const SAMPLE=true,PHONE="";
const en=()=>root.lang==='en';
function setLang(l){root.lang=l;root.dir=l==='ar'?'rtl':'ltr';document.title=root.dataset[l==='ar'?'titleAr':'titleEn'];
  $$('img[data-alt-en]').forEach(i=>{i.dataset.altAr??=i.alt;i.alt=l==='ar'?i.dataset.altAr:i.dataset.altEn});
  $$('option[data-en]').forEach(o=>{o.dataset.ar??=o.textContent;o.textContent=l==='ar'?o.dataset.ar:o.dataset.en});
  try{localStorage.setItem('dashio-sample-site-lang',l)}catch{} document.dispatchEvent(new Event('langchange'))}
$$('.lang').forEach(b=>b.addEventListener('click',()=>setLang(en()?'ar':'en')));
function whatsapp(text){ if(!SAMPLE){window.open('https://wa.me/'+PHONE+'?text='+encodeURIComponent(text),'_blank','noopener');return}
  $('#wam').textContent=text; $('#wa').showModal() }
$('#wac').addEventListener('click',()=>$('#wa').close());
$('#wa').addEventListener('click',ev=>{if(ev.target===$('#wa'))$('#wa').close()});
// opening hours, always in Riyadh time. HOURS[day]=[open,close] in minutes; close may pass midnight
function status(HOURS,el){ const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Riyadh',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
  const d=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(p.weekday),m=+p.hour*60+ +p.minute,y=HOURS[(d+6)%7],n=HOURS[d];
  const f=x=>{x%=1440;const h=Math.floor(x/60),mm=String(x%60).padStart(2,'0'),h12=h%12||12;return h12+(mm==='00'?'':':'+mm)+(en()?(h<12?' AM':' PM'):(h<12?' ص':' م'))};
  let open=false,txt; if(y&&y[1]>1440&&m<y[1]-1440){open=true;txt=f(y[1])} else if(n&&m>=n[0]&&m<n[1]){open=true;txt=f(n[1])}
  if(!open){for(let i=0;i<8;i++){const k=(d+i)%7,h=HOURS[k];if(h&&(i>0||m<h[0])){const days=en()?['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']:['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
    txt=i===0?f(h[0]):(i===1?(en()?'tomorrow ':'غداً '):days[k]+' ')+f(h[0]);break}}}
  el.dataset.open=open; el.textContent=open?(en()?'Open now, until '+txt:'مفتوح الآن حتى '+txt):(en()?'Closed now, opens '+txt:'مغلق الآن، يفتح '+txt);
  $$('[data-day]').forEach(r=>r.classList.toggle('today',r.dataset.day.split(',').includes(String(d)))) }

const HOURS=[[600, 1320], [600, 1320], [600, 1320], [600, 1320], [600, 1320], [960, 1320], [600, 1320]],draw=()=>status(HOURS,$('#st')),pick=n=>{const i=$('input[name='+n+']:checked');return en()?i.dataset.en:i.value};
$('#pain').addEventListener('click',()=>whatsapp(en()?'Hello, I am in pain and need a visit today.\nName: ':'السلام عليكم، عندي ألم وأحتاج موعداً اليوم.\nالاسم: '));
$('#f').addEventListener('submit',ev=>{ ev.preventDefault(); const n=$('#n').value.trim(),o=$('#s').options[$('#s').selectedIndex],er=$('#er');
  if(!n){er.textContent=en()?'Write your name first.':'اكتب اسمك أولاً.';$('#n').focus();return} er.textContent='';
  whatsapp(en()?'Hello, I would like to book.\nName: '+n+'\nService: '+o.dataset.en+'\nDay: '+pick('d')+'\nTime: '+pick('h'):'السلام عليكم، أريد حجز موعد.\nالاسم: '+n+'\nالخدمة: '+o.value+'\nاليوم: '+pick('d')+'\nالوقت: '+pick('h')) });
document.addEventListener('langchange',()=>{draw();$('#er').textContent=''});draw();setInterval(draw,60000);let l0='ar';try{l0=localStorage.getItem('dashio-sample-site-lang')||'ar'}catch{} if(l0==='en')setLang('en');
}
