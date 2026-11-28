const $=s=>document.querySelector(s);

const money=n=>new Intl.NumberFormat('en-IN',{
style:'currency',currency:'INR',maximumFractionDigits:2}
).format(n);

const app={
products:[],sales:[],expenses:0,draft:null,listening:false}
;

const names={
rice:['rice','chawal','चावल','tandul','तांदूळ'],sugar:['sugar','cheeni','chini','चीनी','शक्कर','sakhar','साखर'],atta:['atta','wheat flour','आटा','पीठ','pith'],oil:['oil','cooking oil','tel','तेल'],dal:['dal','toor dal','arhar dal','दाल','अरहर दाल','तूर डाळ'],milk:['milk','doodh','दूध']}
;

async function api(path,options={
}
){
const r=await fetch(path,{
...options,headers:{
'Content-Type':'application/json',...(options.headers||{
}
)}
}
);
const data=await r.json();
if(!r.ok)throw new Error(data.error||'Request failed');
return data;
}

function safe(value){
return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;
',"'":'&#39;'}[c]));}
function time(value){return new Intl.DateTimeFormat('en-IN',{hour:'2-digit',minute:'2-digit'}).format(new Date(value));}
function row(s){return `<div class="row"><span>🧾</span><div><b>${safe(s.product)}</b><small>${s.quantity} ${safe(s.unit)} · ${time(s.createdAt)}</small></div><strong>${money(s.total)}</strong><small>Recorded</small></div>`;}
function render(){
 const today=new Date().toDateString(),sales=app.sales.filter(s=>new Date(s.createdAt).toDateString()===today);
 const total=sales.reduce((n,s)=>n+s.total,0),low=app.products.filter(p=>p.stock<=p.min);
 const profit=sales.reduce((n,s)=>n+s.quantity*(s.unitPrice-(app.products.find(p=>p.id===s.productId)?.cost??s.unitPrice*.72)),0);
 $('#sales-total').textContent=money(total);$('#transactions').textContent=`Live total · ${sales.length} transactions`;
 $('#expenses').textContent=money(app.expenses);$('#profit').textContent=money(profit);
 $('#products').textContent=String(app.products.length).padStart(2,'0');$('#product-count').textContent=app.products.length;
 $('#low-stock').textContent=low.length+' need restocking';
 $('#recent').innerHTML=app.sales.slice(0,4).map(row).join('')||'<p>No sales yet.</p>';
 $('#all-sales').innerHTML=app.sales.map(row).join('')||'<p>No transactions yet.</p>';
 $('#watch').innerHTML=low.map(p=>`<div class="row"><div><b>${safe(p.localName)}</b><small>${p.stock} ${safe(p.unit)} remaining</small></div><strong>Low stock</strong></div>`).join('')||'<p>Stock levels look healthy.</p>';
 renderInventory();
}
function renderInventory(){if(!$('#inventory-rows'))return;const q=($('#search').value||'').toLowerCase();$('#inventory-rows').innerHTML=app.products.filter(p=>(p.name+' '+p.localName).toLowerCase().includes(q)).map(p=>`<div class="row"><div><b>${safe(p.localName)}</b><small>${safe(p.name)}</small></div><strong>${p.stock} ${safe(p.unit)} · ${money(p.price)}</strong></div>`).join('');}
function speak(text){$('#message').textContent=text;$('#status').textContent='Assistant response';if('speechSynthesis'in window){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=$('#language').value;u.rate=.94;speechSynthesis.speak(u);}}
function parse(text){
 const t=text.toLowerCase().replace(/[₹,]/g,' ').replace(/\s+/g,' ').trim();
 const p=app.products.find(x=>(names[x.id]||[x.name,x.localName]).some(n=>t.includes(n.toLowerCase())));
 if(!p)return{error:'I could not identify the product. Try chawal, cheeni, atta, tel, dal or doodh.'};
 const nums=[...t.matchAll(/\d+(?:\.\d+)?/g)].map(m=>Number(m[0]));
 if(nums.length<2)return{error:`I found ${p.localName}, but need quantity and rate. Example: 2 kilo ${p.localName}, 50 rupees per kilo.`};
 const [quantity,unitPrice]=nums;
 if(quantity<=0||unitPrice<=0)return{error:'Please provide a quantity and rate greater than zero.'};
 const voiceUnit=/\b(litre|liter|litres|liters|l)\b|लीटर/.test(t)?'L':'kg';
 if(voiceUnit!==p.unit)return{error:`${p.localName} is tracked in ${p.unit}. Please state quantity in ${p.unit}.`};
 return{productId:p.id,productName:p.localName,quantity,unit:p.unit,unitPrice,total:Math.round(quantity*unitPrice*100)/100};
}
function review(text){
 if(!text.trim())return toast('Please speak or type a sale first.');
 $('#command').value=text;const d=parse(text);
 if(d.error){app.draft=null;$('#confirm').hidden=true;speak(d.error);return toast(d.error);}
 const p=app.products.find(x=>x.id===d.productId);app.draft=d;
 $('#c-product').textContent=d.productName;$('#c-quantity').textContent=d.quantity+' '+d.unit;
 $('#c-rate').textContent=money(d.unitPrice)+' / '+d.unit;$('#c-total').textContent=money(d.total);
 $('#warning').hidden=d.quantity<=p.stock;$('#warning').textContent='Only '+p.stock+' '+p.unit+' available.';
 $('#save').disabled=d.quantity>p.stock;$('#confirm').hidden=false;
 speak(`${d.quantity} ${d.unit} ${d.productName}, ${money(d.unitPrice)} per ${d.unit}. Total ${money(d.total)}. Please confirm.`);
}
async function saveSale(){
 if(!app.draft)return;const b=$('#save');b.disabled=true;b.textContent='Saving…';
 try{const result=await api('/api/sales',{method:'POST',body:JSON.stringify({productId:app.draft.productId,quantity:app.draft.quantity,unitPrice:app.draft.unitPrice})});
 const name=app.draft.productName,unit=app.draft.unit;app.draft=null;$('#confirm').hidden=true;$('#command').value='';
 await load();speak(`Sale successfully recorded. ${result.remainingStock} ${unit} of ${name} remaining.`);
 }catch(e){speak(e.message);toast(e.message);b.disabled=false;b.textContent='✓ Yes, record sale';}
}
async function load(){try{const d=await api('/api/state');app.products=d.products;app.sales=d.sales;app.expenses=d.expenses;render();}catch(e){speak(e.message);}}
function toast(message){const el=$('#toast');el.textContent=message;el.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.style.display='none',3200);}
function listen(){
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Speech){speak('Voice recognition is unavailable in this browser. Please type your sale below.');return;}
 if(app.listening)return;const r=new Speech();r.lang=$('#language').value;r.interimResults=false;r.maxAlternatives=3;app.listening=true;$('#mic').classList.add('listening');$('#mic').disabled=true;$('#status').textContent='Listening…';
 r.onresult=e=>{const transcript=e.results[0][0].transcript;$('#command').value=transcript;review(transcript);};
 r.onerror=e=>speak(e.error==='not-allowed'?'Please allow microphone permission or type your sale.':'I could not hear clearly. Please try again or type your sale.');
 r.onend=()=>{app.listening=false;$('#mic').classList.remove('listening');$('#mic').disabled=false;};
 try{r.start();}catch{app.listening=false;$('#mic').disabled=false;$('#mic').classList.remove('listening');speak('Microphone could not start. Use text entry instead.');}
}
function tab(name){
 ['overview','inventory','history'].forEach(n=>{$('#'+n).hidden=n!==name;document.querySelector('[data-tab="'+n+'"]').classList.toggle('active',n===name);});
 const copy={overview:['Good morning, Ramesh',"Here's what's happening at your store today."],inventory:['Your inventory','Keep an eye on the products that keep your shop moving.'],history:['Sales history','Every confirmed sale, all in one place.']};
 $('#page-title').textContent=copy[name][0];$('#subtitle').textContent=copy[name][1];
}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>tab(b.dataset.tab)));
$('#mic').addEventListener('click',listen);$('#process').addEventListener('click',()=>review($('#command').value));
$('#command').addEventListener('keydown',e=>{if(e.key==='Enter')review(e.currentTarget.value);});
document.querySelectorAll('[data-example]').forEach(b=>b.addEventListener('click',()=>review(b.dataset.example)));
$('#save').addEventListener('click',saveSale);$('#cancel').addEventListener('click',()=>{$('#confirm').hidden=true;app.draft=null;speak('Sale cancelled.');});
$('#refresh').addEventListener('click',load);$('#search').addEventListener('input',renderInventory);
$('#help').addEventListener('click',()=>speak('Say product, quantity and selling rate. I will read it back before saving.'));
$('#date-label').textContent=new Intl.DateTimeFormat('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date()).toUpperCase()+' · YOUR BUSINESS AT A GLANCE';
$('#support').textContent=(window.SpeechRecognition||window.webkitSpeechRecognition)?'Microphone available · Speak naturally':'Voice recognition unavailable · Use text entry below';
load();
