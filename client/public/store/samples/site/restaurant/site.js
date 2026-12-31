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

const HOURS=[[780, 1500], [780, 1500], [780, 1500], [780, 1500], [780, 1560], [810, 1560], [780, 1500]],cart=new Map(),go=$('#send'),goText=go.innerHTML;
const total=()=>[...cart].reduce((s,[b,q])=>s+q*b.dataset.p,0);
function draw(){ $$('.add').forEach(b=>{const q=cart.get(b)||0;b.textContent=q||'+';b.classList.toggle('on',q>0);b.previousElementSibling.hidden=!q;b.setAttribute('aria-label',(en()?'Add '+b.dataset.en:'أضف '+b.dataset.ar)+(q?' ('+q+')':''))});
  if(cart.size)go.textContent=en()?'Send order, '+total()+' SAR':'أرسل الطلب، '+total()+' ريال'; else go.innerHTML=goText; status(HOURS,$('#st')) }
$$('.add').forEach(b=>b.addEventListener('click',()=>{cart.set(b,(cart.get(b)||0)+1);draw()}));
$$('.less').forEach(l=>l.addEventListener('click',()=>{const b=l.nextElementSibling,q=cart.get(b)-1;q>0?cart.set(b,q):cart.delete(b);draw();if(!q)b.focus()}));
go.addEventListener('click',()=>{ if(!cart.size){ $('#menu').scrollIntoView(); return }
  const L=[...cart].map(([b,q])=>q+' × '+(en()?b.dataset.en:b.dataset.ar)+'  '+q*b.dataset.p);
  whatsapp((en()?'Hello, I would like to order:\n':'السلام عليكم، أريد طلب:\n')+L.join('\n')+(en()?'\nTotal: '+total()+' SAR\nPickup name: ':'\nالمجموع: '+total()+' ريال\nاسم المستلم: ')); });
$('#feast').addEventListener('click',()=>whatsapp(en()?'Hello, I would like a feast.\nNumber of people: \nDay and time: ':'السلام عليكم، أريد وليمة.\nعدد الأشخاص: \nاليوم والوقت: '));
document.addEventListener('langchange',draw);draw();setInterval(()=>status(HOURS,$('#st')),60000);let l0='ar';try{l0=localStorage.getItem('dashio-sample-site-lang')||'ar'}catch{} if(l0==='en')setLang('en');
}
