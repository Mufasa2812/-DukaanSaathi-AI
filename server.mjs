import http from 'node:http';

import {
 readFile, writeFile, mkdir, rename }
 from 'node:fs/promises';

import {
 dirname, extname, join, resolve, sep }
 from 'node:path';

import {
 fileURLToPath }
 from 'node:url';

import {
 randomUUID }
 from 'node:crypto';

const ROOT=dirname(fileURLToPath(import.meta.url));

const PUBLIC=join(ROOT,'public');

const PORT=Number(process.env.PORT||3000);

const DATA_FILE=process.env.DATA_FILE||join(ROOT,'data','store.json');

const MAX_BODY=16384;

const seed=()=>({

 products:[
  {
id:'rice',name:'Rice',localName:'Chawal',unit:'kg',stock:30,price:50,cost:38,min:10}
,
  {
id:'sugar',name:'Sugar',localName:'Cheeni',unit:'kg',stock:8,price:46,cost:37,min:10}
,
  {
id:'atta',name:'Wheat flour',localName:'Atta',unit:'kg',stock:24,price:42,cost:31,min:8}
,
  {
id:'oil',name:'Cooking oil',localName:'Tel',unit:'L',stock:16,price:138,cost:119,min:5}
,
  {
id:'dal',name:'Toor dal',localName:'Arhar dal',unit:'kg',stock:6,price:128,cost:105,min:8}
,
  {
id:'milk',name:'Milk',localName:'Doodh',unit:'L',stock:20,price:60,cost:48,min:6}

 ],
 sales:[
  {
id:'demo-1',productId:'milk',product:'Doodh',quantity:4,unit:'L',unitPrice:60,total:240,createdAt:new Date(Date.now()-35*60000).toISOString()}
,
  {
id:'demo-2',productId:'rice',product:'Chawal',quantity:2,unit:'kg',unitPrice:50,total:100,createdAt:new Date(Date.now()-70*60000).toISOString()}
,
  {
id:'demo-3',productId:'sugar',product:'Cheeni',quantity:1,unit:'kg',unitPrice:46,total:46,createdAt:new Date(Date.now()-95*60000).toISOString()}

 ],expenses:[],legacyDemoExpenses:850
}
);

let state;

let writeQueue=Promise.resolve();

async function persist(next){

 writeQueue=writeQueue.then(async()=>{

  await mkdir(dirname(DATA_FILE),{
recursive:true}
);

  const temp=DATA_FILE+'.tmp';

  await writeFile(temp,JSON.stringify(next,null,2),'utf8');

  await rename(temp,DATA_FILE);

 }
);

 return writeQueue;

}

async function loadState(){

 try{

  const data=JSON.parse(await readFile(DATA_FILE,'utf8'));

  if(!Array.isArray(data.products)||!Array.isArray(data.sales))throw new Error('Invalid store data');

  if(!Array.isArray(data.expenses)){
   data.legacyDemoExpenses=Number(data.expenses)||data.legacyDemoExpenses||0;
   data.expenses=[];
   await persist(data);
  }
  if(!Number.isFinite(data.legacyDemoExpenses))data.legacyDemoExpenses=0;
  return data;

 }
catch(error){

  if(error.code!=='ENOENT'&&error.message!=='Invalid store data')throw error;

  const fresh=seed();
await persist(fresh);
return fresh;

 }

}

function send(res,status,payload){

 res.writeHead(status,{
'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
);

 res.end(JSON.stringify(payload));

}

async function readBody(req){

 let raw='';

 for await(const chunk of req){
raw+=chunk;
if(raw.length>MAX_BODY)throw Object.assign(new Error('Request body is too large.'),{
status:413}
);
}

 try{
return JSON.parse(raw||'{}');
}
catch{
throw Object.assign(new Error('Please send valid JSON.'),{
status:400}
);
}

}

function snapshot(){

 return {
products:state.products,sales:[...state.sales].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,100),expenses:state.expenses,legacyDemoExpenses:state.legacyDemoExpenses||0}
;

}

function validateSale(input){

 const productId=String(input.productId||'');

 const quantity=Number(input.quantity),unitPrice=Number(input.unitPrice);

 if(!productId||!Number.isFinite(quantity)||quantity<=0||quantity>100000)throw Object.assign(new Error('Choose a product and enter a valid quantity.'),{
status:400}
);

 if(!Number.isFinite(unitPrice)||unitPrice<=0||unitPrice>10000000)throw Object.assign(new Error('Enter a valid selling price.'),{
status:400}
);

 return {
productId,quantity:Math.round(quantity*100)/100,unitPrice:Math.round(unitPrice*100)/100}
;

}

async function route(req,res){

 const url=new URL(req.url,`http://${req.headers.host||'localhost'}`);

 if(req.method==='GET'&&url.pathname==='/api/health')return send(res,200,{
ok:true,name:'DukaanSaathi AI',version:'1.0.0'}
);

 if(req.method==='GET'&&url.pathname==='/api/state')return send(res,200,snapshot());

 if(req.method==='POST'&&url.pathname==='/api/sales'){

  const input=validateSale(await readBody(req));

  const product=state.products.find(item=>item.id===input.productId);

  if(!product)return send(res,404,{
error:'Product not found. Refresh inventory and try again.'}
);

  if(product.stock<input.quantity)return send(res,409,{
error:`Only ${product.stock} ${product.unit} of ${product.localName} is available.`}
);

  const remainingStock=Math.round((product.stock-input.quantity)*100)/100;

  const total=Math.round(input.quantity*input.unitPrice*100)/100;

  const sale={
id:randomUUID(),productId:product.id,product:product.localName,quantity:input.quantity,unit:product.unit,unitPrice:input.unitPrice,unitCost:product.cost,total,createdAt:new Date().toISOString()}
;

  const next={
...state,products:state.products.map(item=>item.id===product.id?{
...item,stock:remainingStock}
:item),sales:[sale,...state.sales]}
;

  await persist(next);
state=next;

  return send(res,201,{
sale,remainingStock,product:{
id:product.id,name:product.localName}
}
);

 }

 if(req.method==='POST'&&url.pathname==='/api/expenses'){
  const input=await readBody(req);
  const amount=Number(input.amount),category=String(input.category||'').trim(),note=String(input.note||'').trim().slice(0,120);
  const allowed=['Rent','Electricity','Transport','Staff','Packaging','Other'];
  if(!Number.isFinite(amount)||amount<=0||amount>10000000)return send(res,400,{error:'Enter an expense amount greater than zero.'});
  if(!allowed.includes(category))return send(res,400,{error:'Choose a valid expense category.'});
  const expense={id:randomUUID(),amount:Math.round(amount*100)/100,category,note,createdAt:new Date().toISOString()};
  const next={...state,expenses:[expense,...state.expenses]};
  await persist(next);state=next;
  return send(res,201,{ok:true,expense});
 }

 if(req.method==='POST'&&url.pathname==='/api/restock'){

  const input=await readBody(req);
  const productId=String(input.productId||'');
  const quantity=Number(input.quantity);
  if(!productId||!Number.isFinite(quantity)||quantity<=0||quantity>100000){
   return send(res,400,{error:'Choose a product and enter a restock quantity greater than zero.'});
  }
  const product=state.products.find(item=>item.id===productId);
  if(!product)return send(res,404,{error:'Product not found. Refresh inventory and try again.'});
  const updatedStock=Math.round((product.stock+quantity)*100)/100;
  const next={...state,products:state.products.map(item=>item.id===productId?{...item,stock:updatedStock}:item)};
  await persist(next);
  state=next;
  return send(res,200,{ok:true,productId,product:product.localName,added:quantity,unit:product.unit,stock:updatedStock});
 }

 if(req.method==='POST'&&url.pathname==='/api/reset'){

  const next=seed();
await persist(next);
state=next;
return send(res,200,{
ok:true,...snapshot()}
);

 }

 if(url.pathname.startsWith('/api/'))return send(res,404,{
error:'API route not found.'}
);

 if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,{
error:'Method not allowed.'}
);

 const requested=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));

 const safe=requested.replace(/^([/\\]|\.\.(?:[/\\]|$))+/, '');

 const path=resolve(PUBLIC,safe);

 if(path!==PUBLIC&&!path.startsWith(PUBLIC+sep))return send(res,403,{
error:'Forbidden.'}
);

 try{

  const data=await readFile(path);

  const types={
'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'}
;

  res.writeHead(200,{
'Content-Type':types[extname(path)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}
);

  res.end(req.method==='HEAD'?undefined:data);

 }
catch{
return send(res,404,{
error:'Page not found.'}
);
}

}

async function main(){

 state=await loadState();

 const server=http.createServer((req,res)=>route(req,res).catch(error=>{

  console.error('[request-error]',error);

  if(!res.headersSent)send(res,error.status||500,{
error:error.status?error.message:'Something went wrong. Please try again.'}
);

  else res.destroy();

 }
));

 server.listen(PORT,'0.0.0.0',()=>console.log(`DukaanSaathi AI listening on port ${PORT}`));

 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));

}

main().catch(error=>{
console.error('Could not start DukaanSaathi AI:',error);
process.exit(1);
}
);
