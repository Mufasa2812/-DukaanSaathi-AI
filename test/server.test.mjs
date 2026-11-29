import test from 'node:test';

import assert from 'node:assert/strict';

import {
spawn}
 from 'node:child_process';

import {
mkdtemp,rm}
 from 'node:fs/promises';

import {
tmpdir}
 from 'node:os';

import {
join}
 from 'node:path';

test('HTTP app starts, records sales, persists stock and rejects invalid sales',async t=>{

 const dir=await mkdtemp(join(tmpdir(),'dukaansaathi-'));

 const port=34000+Math.floor(Math.random()*1000);

 const child=spawn(process.execPath,['server.mjs'],{
cwd:new URL('..',import.meta.url),env:{
...process.env,PORT:String(port),DATA_FILE:join(dir,'store.json')}
,stdio:'ignore'}
);

 const base='http://127.0.0.1:'+port;

 t.after(async()=>{
child.kill('SIGTERM');
await rm(dir,{
recursive:true,force:true}
);
}
);

 let ready=false;

 for(let i=0;
i<50;
i++){
try{
const r=await fetch(base+'/api/health');
if(r.ok){
ready=true;
break;
}
}
catch{
}
await new Promise(r=>setTimeout(r,100));
}

 assert.equal(ready,true);

 const page=await fetch(base);
assert.equal(page.status,200);
assert.match(await page.text(),/DukaanSaathi AI/);

 const before=await(await fetch(base+'/api/state')).json();
const stock=before.products.find(p=>p.id==='rice').stock;

 const saleResponse=await fetch(base+'/api/sales',{
method:'POST',headers:{
'content-type':'application/json'}
,body:JSON.stringify({
productId:'rice',quantity:2,unitPrice:50}
)}
);

 assert.equal(saleResponse.status,201);
const sale=await saleResponse.json();
assert.equal(sale.sale.total,100);
assert.equal(sale.remainingStock,stock-2);

 const after=await(await fetch(base+'/api/state')).json();
assert.equal(after.products.find(p=>p.id==='rice').stock,stock-2);
assert.equal(after.sales[0].total,100);

 const over=await fetch(base+'/api/sales',{
method:'POST',headers:{
'content-type':'application/json'}
,body:JSON.stringify({
productId:'rice',quantity:99999,unitPrice:50}
)}
);
assert.equal(over.status,409);

 const restock=await fetch(base+'/api/restock',{
method:'POST',headers:{'content-type':'application/json'},
body:JSON.stringify({productId:'sugar',quantity:7})
});
 assert.equal(restock.status,200);
 const restocked=await restock.json();
 assert.equal(restocked.stock,15);
 const stateAfterRestock=await(await fetch(base+'/api/state')).json();
 assert.equal(stateAfterRestock.products.find(p=>p.id==='sugar').stock,15);

 const invalidRestock=await fetch(base+'/api/restock',{
method:'POST',headers:{'content-type':'application/json'},
body:JSON.stringify({productId:'sugar',quantity:-2})
});
 assert.equal(invalidRestock.status,400);

 const expenseResponse=await fetch(base+'/api/expenses',{
method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({amount:125,category:'Electricity',note:'Monthly bill'})
});
 assert.equal(expenseResponse.status,201);
 const expenseData=await expenseResponse.json();assert.equal(expenseData.expense.amount,125);
 const expenseState=await(await fetch(base+'/api/state')).json();
 assert.equal(expenseState.expenses[0].category,'Electricity');assert.equal(expenseState.expenses[0].note,'Monthly bill');
 const invalidExpense=await fetch(base+'/api/expenses',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({amount:-10,category:'Electricity'})});
 assert.equal(invalidExpense.status,400);
 const invalidCategory=await fetch(base+'/api/expenses',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({amount:50,category:'Lottery'})});
 assert.equal(invalidCategory.status,400);

 const invalid=await fetch(base+'/api/sales',{
method:'POST',headers:{
'content-type':'application/json'}
,body:JSON.stringify({
productId:'rice',quantity:-1,unitPrice:50}
)}
);
assert.equal(invalid.status,400);

}
);

