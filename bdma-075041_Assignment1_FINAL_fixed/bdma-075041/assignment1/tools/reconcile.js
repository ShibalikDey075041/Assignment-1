// Compares the cleaning log against the generator's answer key. Run: node tools/reconcile.js
const fs=require('fs'),path=require('path');const R=path.join(__dirname,'..');
const m=JSON.parse(fs.readFileSync(path.join(R,'data/raw/generation_manifest.json')));
const l=JSON.parse(fs.readFileSync(path.join(R,'outputs/cleaning_log.json')));
const byId=Object.fromEntries(l.checks.map(c=>[c.id,c]));let bad=0;
for(const [k,n] of Object.entries(m.injected)){const f=byId[k]?byId[k].found:undefined;const ok=f===n;if(!ok)bad++;console.log((ok?'PASS':'FAIL'),k.padEnd(34),'injected',String(n).padStart(3),'found',f);}
const noIssue=['customers.signup_in_future','orders.order_before_signup','orders.line_price_vs_catalogue'];
for(const k of noIssue){const ok=byId[k].found===0;if(!ok)bad++;console.log(ok?'PASS':'FAIL',k.padEnd(34),'expected 0 found',byId[k].found);}
const o=byId['orders.bulk_outliers'];const ok2=o.found===m.legit_outliers.length;if(!ok2)bad++;console.log(ok2?'PASS':'FAIL','orders.bulk_outliers'.padEnd(34),'planted',m.legit_outliers.length,'kept',o.found);
const rej=Object.keys(m.injected).filter(k=>/missing_customer_id|unknown_customer|missing_order_date|future_date|unknown_product|quantity_not_positive|discount_out_of_range/.test(k)).reduce((s,k)=>s+m.injected[k],0);
const ok3=l.flow.orders.rejected===rej&&l.flow.orders.clean===m.truth_rows.orders-rej;if(!ok3)bad++;
console.log(ok3?'PASS':'FAIL','orders flow: truth',m.truth_rows.orders,'- quarantined',rej,'=',m.truth_rows.orders-rej,'| log clean',l.flow.orders.clean);
const ok4=Object.values(l.checks).every(c=>c.remaining_after===0);if(!ok4)bad++;console.log(ok4?'PASS':'FAIL','every check has 0 left after cleaning');
console.log(bad?`\n${bad} MISMATCH(ES)`:'\nAll reconciled.');process.exit(bad?1:0);
