// Builds docs/sample_documents.md from the real files (so the samples can never drift from the data). Run: node tools/make_samples.js
const fs=require('fs'),path=require('path');const R=path.join(__dirname,'..');
const rd=f=>fs.readFileSync(path.join(R,f),'utf8').trim().split('\n').map(l=>JSON.parse(l));
const M=JSON.parse(fs.readFileSync(path.join(R,'data/raw/generation_manifest.json')));
const rawC=rd('data/raw/customers.jsonl'),rawP=rd('data/raw/products.jsonl'),rawO=rd('data/raw/orders.jsonl');
const cC=rd('data/clean/customers.jsonl'),cP=rd('data/clean/products.jsonl'),cO=rd('data/clean/orders.jsonl'),rej=rd('data/rejected/orders.jsonl');
const J=o=>'```json\n'+JSON.stringify(o,null,2)+'\n```\n';
const id=k=>M.ids[k][0];
const first=(a,f,v)=>a.find(x=>x[f]===v);
let md='# Sample documents\n\nEvery document below is copied from the files in `data/` by `tools/make_samples.js`. All data is **synthetic**.\n\n## Clean documents (what the queries run on)\n\n';
const oc=cO.find(o=>o.items.length===3);
md+='### `orders` - one order, order lines embedded\n'+J(oc)+'\n### `customers`\n'+J(cC.find(c=>c._id===oc.customer_id))+'\n### `products` (one of the products on that order)\n'+J(cP.find(p=>p._id===oc.items[0].product_id))+'\n';
md+='## Raw (dirty) documents and what the cleaning did\n\n';
const ex=[['customers.city_variants',rawC,'customer_id','city spelled "Bangalore"/lower-case etc. -> canonical city'],['customers.date_format_dmy',rawC,'customer_id','signup_date as DD/MM/YYYY text -> Date'],['customers.missing_email',rawC,'customer_id','email absent or "" -> null'],
['products.category_variants',rawP,'product_id','category typo/case -> canonical category'],['products.price_as_string',rawP,'product_id','price as text -> number'],
['orders.quantity_as_string',rawO,'order_id','quantity as text -> number'],['orders.date_format_dmy',rawO,'order_id','order_date as DD/MM/YYYY text -> Date'],['orders.status_variants',rawO,'order_id','status variant -> canonical status'],['orders.total_mismatch',rawO,'order_id','total_amount does not equal the sum of lines -> recomputed']];
for(const [k,src,key,what] of ex){const i=id(k);md+=`### ${k}  (${key} ${i}) - ${what}\n**Raw**\n`+J(src.find(x=>x[key]===i));
 const cl=(k.startsWith('customers')?cC:k.startsWith('products')?cP:cO).find(x=>x._id===i);md+='**Clean**\n'+J(cl);}
for(const k of ['orders.unknown_customer','orders.quantity_not_positive','orders.future_date']){const i=id(k);md+=`### ${k}  (order ${i}) - quarantined, not loaded into \`orders\`\n**Raw**\n`+J(rawO.find(x=>x.order_id===i));md+='**In `rejected_orders`** (reason added)\n'+J(rej.find(x=>x._id===i||x.order_id===i)||rej.find(x=>x._id===i));}
fs.writeFileSync(path.join(R,'docs/sample_documents.md'),md);console.log('written',md.length,'chars');
