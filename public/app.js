import { parseSaleCommand } from './voice-parser.js';

const $=s=>document.querySelector(s);

const money=n=>new Intl.NumberFormat('en-IN',{
style:'currency',currency:'INR',maximumFractionDigits:2}
).format(n);

const app={
products:[],sales:[],expenses:[],legacyDemoExpenses:0,draft:null,listening:false}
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
return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function time(value){return new Intl.DateTimeFormat('en-IN',{hour:'2-digit',minute:'2-digit'}).format(new Date(value));}
function row(s){return `<div class="row"><span>🧾</span><div><b>${safe(s.product)}</b><small>${s.quantity} ${safe(s.unit)} · ${time(s.createdAt)}</small></div><strong>${money(s.total)}</strong><small>Recorded</small></div>`;}
function render(){
 const today=new Date().toDateString(),sales=app.sales.filter(s=>new Date(s.createdAt).toDateString()===today);
 const total=sales.reduce((n,s)=>n+s.total,0),low=app.products.filter(p=>p.stock<=p.min);
 const profit=sales.reduce((n,s)=>n+s.quantity*(s.unitPrice-(s.unitCost??app.products.find(p=>p.id===s.productId)?.cost??s.unitPrice*.72)),0);
 $('#sales-total').textContent=money(total);$('#transactions').textContent=`Live total · ${sales.length} transactions`;
 const cogs=sales.reduce((n,s)=>n+s.quantity*(s.unitCost??app.products.find(p=>p.id===s.productId)?.cost??s.unitPrice*.72),0);
 const expenses=app.expenses.filter(e=>new Date(e.createdAt).toDateString()===today),expenseTotal=expenses.reduce((n,e)=>n+e.amount,0),net=profit-expenseTotal;
 $('#report-date').textContent=new Intl.DateTimeFormat('en-IN',{weekday:'long',day:'numeric',month:'short',year:'numeric'}).format(new Date());
 $('#report-count').textContent=String(sales.length);
 $('#report-revenue').textContent=money(total);
 $('#report-cogs').textContent=money(cogs);
 $('#report-gross').textContent=money(profit);
 $('#report-expenses').textContent=money(expenseTotal);
 $('#report-net').textContent=money(net);
 $('#report-expense-list').innerHTML=expenses.length?expenses.map(e=>'<div class="expense-row"><span><b>'+safe(e.category)+'</b><small>'+safe(e.note||'No note')+' · '+time(e.createdAt)+'</small></span><strong>'+money(e.amount)+'</strong></div>').join(''):'<small>No expenses recorded today.</small>';
 const byProduct=new Map();
 sales.forEach(s=>{const item=byProduct.get(s.product)||{quantity:0,unit:s.unit,revenue:0};item.quantity+=s.quantity;item.revenue+=s.total;byProduct.set(s.product,item);});
 $('#report-products').innerHTML=byProduct.size?[...byProduct].map(([name,item])=>`<div class="report-product"><span>${safe(name)} <small>${item.quantity} ${safe(item.unit)}</small></span><strong>${money(item.revenue)}</strong></div>`).join(''):'<small>No sales recorded today.</small>';
 $('#expenses').textContent=money(expenseTotal);$('#profit').textContent=money(profit);
 $('#products').textContent=String(app.products.length).padStart(2,'0');$('#product-count').textContent=app.products.length;
 $('#low-stock').textContent=low.length+' need restocking';
 $('#recent').innerHTML=app.sales.slice(0,4).map(row).join('')||'<p>No sales yet.</p>';
 $('#all-sales').innerHTML=app.sales.map(row).join('')||'<p>No transactions yet.</p>';
 $('#watch').innerHTML=low.map(p=>{const target=Math.max(p.min*2,p.min+5),suggested=Math.max(1,Math.ceil(target-p.stock));return `<div class="row"><div><b>${safe(p.localName)}</b><small>${p.stock} ${safe(p.unit)} left · suggest +${suggested} ${safe(p.unit)}</small></div><button class="restock" data-restock="${safe(p.id)}" data-quantity="${suggested}">Restock +${suggested}</button></div>`;}).join('')||'<p>Stock levels look healthy.</p>';
 renderInventory();
}
async function restock(productId,quantity){
 try{
  const result=await api('/api/restock',{method:'POST',body:JSON.stringify({productId,quantity})});
  toast(result.product+' restocked. New stock: '+result.stock+' '+result.unit+'.');
  await load();
 }catch(error){toast(error.message);}
}
async function addExpense(){
 const amount=Number($('#expense-amount').value),category=$('#expense-category').value,note=$('#expense-note').value.trim();
 const button=$('#add-expense');button.disabled=true;
 try{await api('/api/expenses',{method:'POST',body:JSON.stringify({amount,category,note})});$('#expense-amount').value='';$('#expense-note').value='';toast('Expense saved successfully.');await load();}
 catch(error){toast(error.message);}
 finally{button.disabled=false;}
}
function renderInventory(){if(!$('#inventory-rows'))return;const q=($('#search').value||'').toLowerCase();$('#inventory-rows').innerHTML=app.products.filter(p=>(p.name+' '+p.localName).toLowerCase().includes(q)).map(p=>`<div class="row"><div><b>${safe(p.localName)}</b><small>${safe(p.name)}</small></div><strong>${p.stock} ${safe(p.unit)} · ${money(p.price)}</strong></div>`).join('');}
function speak(text){$('#message').textContent=text;$('#status').textContent='Assistant response';if('speechSynthesis'in window){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=$('#language').value;u.rate=.94;speechSynthesis.speak(u);}}
const parse=(text)=>parseSaleCommand(text,app.products);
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
async function load(){try{const d=await api('/api/state');app.products=d.products;app.sales=d.sales;app.expenses=Array.isArray(d.expenses)?d.expenses:[];app.legacyDemoExpenses=d.legacyDemoExpenses||0;render();}catch(e){speak(e.message);}}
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
$('#save').addEventListener('click',saveSale);$('#add-expense').addEventListener('click',addExpense);$('#cancel').addEventListener('click',()=>{$('#confirm').hidden=true;app.draft=null;speak('Sale cancelled.');});
$('#watch').addEventListener('click',e=>{const b=e.target.closest('[data-restock]');if(b)restock(b.dataset.restock,Number(b.dataset.quantity));});
$('#refresh').addEventListener('click',load);$('#search').addEventListener('input',renderInventory);
$('#help').addEventListener('click',()=>speak('Say product, quantity and selling rate. I will read it back before saving.'));
$('#date-label').textContent=new Intl.DateTimeFormat('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date()).toUpperCase()+' · YOUR BUSINESS AT A GLANCE';
$('#support').textContent=(window.SpeechRecognition||window.webkitSpeechRecognition)?'Microphone available · Speak naturally':'Voice recognition unavailable · Use text entry below';
load();
