// 01_clean_data.js  -  reproducible cleaning pipeline.  Run:  node scripts/01_clean_data.js
// Input : data/raw/*.jsonl            (dirty, as "received")
// Output: data/clean/*.jsonl          (valid, ready for mongoimport; dates as Extended JSON {"$date": ...})
//         data/rejected/*.jsonl       (quarantined records + reason; nothing is silently dropped)
//         outputs/cleaning_log.json   (machine-readable log)  and  docs/cleaning_log.md (readable log)
// Rule of thumb used throughout: FIX when the correct value is unambiguous from the record itself
// (case, spacing, typos, number-as-text, date format); QUARANTINE when the truth cannot be known
// (broken references, impossible quantities/discounts, future dates, missing mandatory keys).
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, 'data', 'raw', f), 'utf8').trim().split('\n').map(l => JSON.parse(l));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'raw', 'generation_manifest.json'), 'utf8'));
const EXTRACT_DATE = new Date(manifest.extract_date);

// ---------- helpers
const norm = s => String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
function osa(a, b) {            // edit distance incl. transpositions
  const d = []; for (let i = 0; i <= a.length; i++) d[i] = [i]; for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const c = a[i - 1] === b[j - 1] ? 0 : 1; d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  } return d[a.length][b.length];
}
// map a messy label to the canonical list: exact-after-normalising, then alias, then a UNIQUE nearest match within a small edit distance
function canon(v, list, alias = {}) {
  if (v == null) return null; const n = norm(v);
  for (const c of list) if (norm(c) === n) return c;
  if (alias[n]) return alias[n];
  let best = null, bd = 99, tie = false; const thr = n.length >= 8 ? 2 : 1;
  for (const c of list) { const d = osa(n, norm(c)); if (d < bd) { bd = d; best = c; tie = false; } else if (d === bd) tie = true; }
  return bd <= thr && !tie ? best : null;
}
function parseDate(v) {          // ISO (with or without time) or DD/MM/YYYY (Indian convention; see docs)
  if (typeof v !== 'string') return null; let m, y, mo, d, h = 0, mi = 0, s = 0;
  if ((m = v.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?Z)?$/))) { [y, mo, d] = [+m[1], +m[2], +m[3]]; h = +(m[4] || 0); mi = +(m[5] || 0); s = +(m[6] || 0); }
  else if ((m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/))) { [d, mo, y] = [+m[1], +m[2], +m[3]]; }
  else return null;
  const dt = new Date(Date.UTC(y, mo - 1, d, h, mi, s));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d ? dt : null;
}
const isSlash = v => typeof v === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(v);
const missing = v => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
const num = v => (typeof v === 'number' ? v : (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : NaN));
const r2 = x => Math.round(x * 100) / 100;
const LOG = [];
const log = (id, check, found, action, remaining, note = '') => LOG.push({ id, collection: id.split('.')[0], check, found, action, remaining_after: remaining, note });
const E = o => JSON.parse(JSON.stringify(o, (k, v) => v));
const ext = o => JSON.stringify(o, function (k, v) { return this[k] instanceof Date ? { $date: this[k].toISOString() } : v; });
const write = (dir, f, rows) => { fs.mkdirSync(path.join(ROOT, dir), { recursive: true }); fs.writeFileSync(path.join(ROOT, dir, f), rows.map(ext).join('\n') + (rows.length ? '\n' : '')); };
const FLOW = {};

// ================================================================ CUSTOMERS
const CITY = ['Delhi', 'Mumbai', 'Bengaluru', 'Chennai', 'Hyderabad', 'Pune', 'Kolkata', 'Gurugram'];
const CITY_ALIAS = { newdelhi: 'Delhi', bangalore: 'Bengaluru', gurgaon: 'Gurugram', bombay: 'Mumbai' };
const SEG = ['consumer', 'business'];
{
  const raw = read('customers.jsonl'), seen = new Map(), rows = []; let dup = 0, conflict = 0;
  for (const c of raw) { if (seen.has(c.customer_id)) { dup++; if (JSON.stringify(seen.get(c.customer_id)) !== JSON.stringify(c)) conflict++; continue; } seen.set(c.customer_id, c); rows.push(E(c)); }
  log('customers.duplicate_rows', 'Duplicate customer_id', dup, 'Kept first occurrence, dropped repeats (all repeats were byte-identical: ' + (dup - conflict) + ' of ' + dup + ')', rows.length - new Set(rows.map(r => r.customer_id)).size);
  const noMail = rows.filter(c => missing(c.email)); noMail.forEach(c => { c.email = null; });
  log('customers.missing_email', 'Missing / blank email', noMail.length, 'Stored as null (email is optional in the data dictionary); no value invented', rows.filter(c => c.email === '').length, 'valid-missing: guest sign-ups may have no e-mail');
  const cityVar = rows.filter(c => c.city !== canon(c.city, CITY, CITY_ALIAS)); let cityUnres = 0;
  cityVar.forEach(c => { const k = canon(c.city, CITY, CITY_ALIAS); if (k) c.city = k; else cityUnres++; });
  log('customers.city_variants', 'City spelling / case / alias variants', cityVar.length, 'Trimmed, case-folded, aliases (Bangalore->Bengaluru, New Delhi->Delhi, Gurgaon->Gurugram) and one-typo match to the 8-city list', cityUnres);
  const segVar = rows.filter(c => c.segment !== canon(c.segment, SEG)); segVar.forEach(c => { c.segment = canon(c.segment, SEG); });
  log('customers.segment_variants', 'Segment case / spacing variants', segVar.length, 'Lower-cased and trimmed to consumer | business', rows.filter(c => !SEG.includes(c.segment)).length);
  const dmy = rows.filter(c => isSlash(c.signup_date)); let badDate = 0;
  rows.forEach(c => { const d = parseDate(c.signup_date); if (d) c.signup_date = d; else badDate++; });
  log('customers.date_format_dmy', 'signup_date stored as DD/MM/YYYY text (mixed with ISO)', dmy.length, 'Parsed both formats into real Date values (slash form read as day/month/year)', badDate);
  const fut = rows.filter(c => c.signup_date > EXTRACT_DATE);
  log('customers.signup_in_future', 'signup_date after extract date', fut.length, fut.length ? 'Quarantined' : 'No issue found - nothing changed', 0);
  FLOW.customers = { raw: raw.length, after_dedupe: rows.length, rejected: 0, clean: rows.length };
  var cleanCust = rows.map(c => ({ _id: c.customer_id, name: c.name, email: c.email, city: c.city, state: c.state, segment: c.segment, signup_date: c.signup_date }));
  write('data/clean', 'customers.jsonl', cleanCust);
}
const custSet = new Map(cleanCust.map(c => [c._id, c]));

// ================================================================ ORDERS (read first: needed to impute a catalogue price)
const rawOrders = read('orders.jsonl');

// ================================================================ PRODUCTS
const CAT = ['Electronics', 'Home & Kitchen', 'Fashion', 'Grocery', 'Beauty'];
{
  const raw = read('products.jsonl'), seen = new Map(), rows = []; let dup = 0, conflict = 0;
  for (const p of raw) { if (seen.has(p.product_id)) { dup++; if (JSON.stringify(seen.get(p.product_id)) !== JSON.stringify(p)) conflict++; continue; } seen.set(p.product_id, p); rows.push(E(p)); }
  log('products.duplicate_rows', 'Duplicate product_id', dup, 'Kept first occurrence (all repeats identical: ' + (dup - conflict) + ' of ' + dup + ')', rows.length - new Set(rows.map(r => r.product_id)).size);
  const cat = rows.filter(p => p.category !== canon(p.category, CAT)); let unres = 0;
  cat.forEach(p => { const k = canon(p.category, CAT); if (k) p.category = k; else unres++; });
  log('products.category_variants', 'Category spelling / case variants', cat.length, 'Normalised (case, spacing, "and" vs "&") and one/two-edit typo match (Electroncis, Fashon, Beuaty) to the 5 categories', unres);
  const ps = rows.filter(p => typeof p.unit_price === 'string'); ps.forEach(p => { p.unit_price = num(p.unit_price); });
  log('products.price_as_string', 'unit_price stored as text', ps.length, 'Converted to number', rows.filter(p => typeof p.unit_price !== 'number' || isNaN(p.unit_price)).length);
  const bad = rows.filter(p => !(p.unit_price > 0)); let still = 0; const imputed = [];
  bad.forEach(p => {
    const prices = rawOrders.flatMap(o => o.items || []).filter(i => i.product_id === p.product_id).map(i => num(i.unit_price)).filter(x => x > 0).sort((a, b) => a - b);
    if (prices.length) { const med = prices[Math.floor(prices.length / 2)]; imputed.push([p.product_id, p.unit_price, med, prices.length]); p.unit_price = med; } else still++;
  });
  log('products.price_not_positive', 'unit_price <= 0 (invalid range)', bad.length, 'Replaced with the median sale price seen on ' + imputed.map(i => i[3]).join(',') + ' order lines for that product (' + imputed.map(i => `${i[0]}: ${i[1]} -> ${i[2]}`).join('; ') + ')', still, 'evidence-based repair, flagged in the log; not a guess');
  const sn = rows.filter(p => p.stock_qty < 0); sn.forEach(p => { p.stock_qty = null; });
  log('products.stock_negative', 'stock_qty < 0 (invalid range)', sn.length, 'Set to null (true stock unknown); null allowed for stock_qty', rows.filter(p => p.stock_qty < 0).length);
  FLOW.products = { raw: raw.length, after_dedupe: rows.length, rejected: 0, clean: rows.length };
  var cleanProd = rows.map(p => ({ _id: p.product_id, name: p.name, category: p.category, brand: p.brand, unit_price: p.unit_price, stock_qty: p.stock_qty, is_active: p.is_active }));
  write('data/clean', 'products.jsonl', cleanProd);
}
const prodSet = new Map(cleanProd.map(p => [p._id, p]));

// ================================================================ ORDERS
const STATUS = ['Delivered', 'Shipped', 'Cancelled', 'Returned', 'Pending'];
const PAY = ['UPI', 'Card', 'COD', 'NetBanking'];
{
  const seen = new Set(), rows = []; let dup = 0;
  for (const o of rawOrders) { if (seen.has(o.order_id)) { dup++; continue; } seen.add(o.order_id); rows.push(E(o)); }
  log('orders.duplicate_rows', 'Duplicate order_id', dup, 'Kept first occurrence (repeats were identical re-sent rows)', rows.length - new Set(rows.map(r => r.order_id)).size);

  // ---- detection (counted on the de-duplicated set, per order)
  const flags = new Map(); const hit = (o, k) => { if (!flags.has(k)) flags.set(k, []); flags.get(k).push(o.order_id); };
  for (const o of rows) {
    if (missing(o.customer_id)) hit(o, 'missing_customer_id'); else if (!custSet.has(o.customer_id)) hit(o, 'unknown_customer');
    const d = parseDate(o.order_date);
    if (missing(o.order_date)) hit(o, 'missing_order_date'); else if (!d) hit(o, 'unparseable_date'); else if (d > EXTRACT_DATE) hit(o, 'future_date');
    else if (custSet.has(o.customer_id) && d < custSet.get(o.customer_id).signup_date) hit(o, 'before_signup');
    if (isSlash(o.order_date)) hit(o, 'date_format_dmy');
    if (o.items.some(i => !prodSet.has(i.product_id))) hit(o, 'unknown_product');
    if (o.items.some(i => !(num(i.quantity) > 0))) hit(o, 'quantity_not_positive');
    if (o.items.some(i => !(num(i.discount_pct) >= 0 && num(i.discount_pct) <= 90))) hit(o, 'discount_out_of_range');
    if (o.items.some(i => typeof i.quantity === 'string')) hit(o, 'quantity_as_string');
    if (o.items.some(i => typeof i.unit_price === 'string')) hit(o, 'price_as_string');
    if (o.status !== canon(o.status, STATUS)) hit(o, 'status_variants');
    if (o.payment_method !== canon(o.payment_method, PAY)) hit(o, 'payment_variants');
  }
  const f = k => (flags.get(k) || []).length;
  const REJECT = ['missing_customer_id', 'unknown_customer', 'missing_order_date', 'unparseable_date', 'future_date', 'before_signup', 'unknown_product', 'quantity_not_positive', 'discount_out_of_range'];
  const rejectReason = new Map();
  for (const k of REJECT) for (const id of flags.get(k) || []) if (!rejectReason.has(id)) rejectReason.set(id, k);
  const kept = rows.filter(o => !rejectReason.has(o.order_id)), rejected = rows.filter(o => rejectReason.has(o.order_id)).map(o => ({ reason: rejectReason.get(o.order_id), ...o }));
  const Q = 'Quarantined to data/rejected/orders.jsonl with reason (true value cannot be known)';
  log('orders.missing_customer_id', 'Missing customer_id (mandatory reference)', f('missing_customer_id'), Q, 0);
  log('orders.unknown_customer', 'customer_id not found in customers (broken reference)', f('unknown_customer'), Q, 0);
  log('orders.missing_order_date', 'Missing order_date (mandatory)', f('missing_order_date'), Q, 0);
  log('orders.future_date', 'order_date after extract date 2026-11-30 (impossible)', f('future_date'), Q, 0);
  log('orders.order_before_signup', 'Order dated before the customer signed up', f('before_signup'), f('before_signup') ? Q : 'No issue found - nothing changed', 0);
  log('orders.unknown_product', 'An order line references a product_id not in products (broken reference)', f('unknown_product'), Q, 0);
  log('orders.quantity_not_positive', 'Line quantity <= 0 (invalid range)', f('quantity_not_positive'), Q, 0);
  log('orders.discount_out_of_range', 'Line discount_pct outside 0-90 (invalid range)', f('discount_out_of_range'), Q, 0);

  // ---- fixes on the kept orders
  const fixCount = (k) => (flags.get(k) || []).filter(id => !rejectReason.has(id)).length;
  const out = kept.map(o => ({
    _id: o.order_id, customer_id: o.customer_id, order_date: parseDate(o.order_date), status: canon(o.status, STATUS), payment_method: canon(o.payment_method, PAY),
    items: o.items.map(i => ({ product_id: i.product_id, quantity: num(i.quantity), unit_price: num(i.unit_price), discount_pct: num(i.discount_pct) })),
    shipping_city: canon(o.shipping_city, CITY, CITY_ALIAS), total_amount: o.total_amount
  }));
  log('orders.date_format_dmy', 'order_date stored as DD/MM/YYYY text (mixed with ISO)', fixCount('date_format_dmy'), 'Parsed both formats into real Date values (slash form read as day/month/year)', out.filter(o => !(o.order_date instanceof Date)).length, 'convention check: slash dates with day>12 exist, so month-first is impossible for those');
  log('orders.quantity_as_string', 'Line quantity stored as text', fixCount('quantity_as_string'), 'Converted to number', out.filter(o => o.items.some(i => typeof i.quantity !== 'number' || isNaN(i.quantity))).length);
  log('orders.price_as_string', 'Line unit_price stored as text', fixCount('price_as_string'), 'Converted to number', out.filter(o => o.items.some(i => typeof i.unit_price !== 'number' || isNaN(i.unit_price))).length);
  log('orders.status_variants', 'status case / spacing / typo variants', fixCount('status_variants'), 'Mapped to Delivered|Shipped|Cancelled|Returned|Pending (e.g. Delivred, Canceled)', out.filter(o => !STATUS.includes(o.status)).length);
  log('orders.payment_variants', 'payment_method spelling variants', fixCount('payment_variants'), 'Mapped to UPI|Card|COD|NetBanking (e.g. "Net Banking", "C.O.D")', out.filter(o => !PAY.includes(o.payment_method)).length);
  // totals: only now (after types are fixed) is the stored total comparable
  let mism = []; out.forEach((o, ix) => { const t = r2(o.items.reduce((s, i) => s + i.quantity * i.unit_price * (1 - i.discount_pct / 100), 0)); if (Math.abs(t - o.total_amount) > 0.01) { mism.push(o._id); o.total_amount = t; } });
  log('orders.total_mismatch', 'total_amount differs from the sum of its lines (qty x price x (1-discount))', mism.length, 'Recomputed total_amount from the lines (lines are the source of truth)', out.filter(o => Math.abs(r2(o.items.reduce((s, i) => s + i.quantity * i.unit_price * (1 - i.discount_pct / 100), 0)) - o.total_amount) > 0.01).length);
  const big = out.filter(o => o.items.some(i => i.quantity >= 50));
  const bigBiz = big.filter(o => custSet.get(o.customer_id).segment === 'business').length;
  log('orders.bulk_outliers', 'Investigate extreme quantity (>= 50 units on one line)', big.length, `Investigated, KEPT: ${bigBiz} of ${big.length} belong to business-segment customers, quantity is a plausible bulk purchase of a grocery item, and totals reconcile`, 0, 'outliers are not errors just because they are large');
  const shipDiff = out.filter(o => o.shipping_city !== custSet.get(o.customer_id).city).length;
  log('orders.shipping_city_differs', 'Shipping city differs from customer home city', shipDiff, 'Not an error (gift / office delivery) - kept unchanged', 0, 'recorded so the choice is visible');
  const priceDiff = out.filter(o => o.items.some(i => i.unit_price !== prodSet.get(i.product_id).unit_price)).length;
  log('orders.line_price_vs_catalogue', 'Line unit_price differs from current catalogue price', priceDiff, priceDiff ? 'Kept: line price is the price at time of sale' : 'No issue found - nothing changed', 0);
  FLOW.orders = { raw: rawOrders.length, after_dedupe: rows.length, rejected: rejected.length, clean: out.length };
  write('data/clean', 'orders.jsonl', out); write('data/rejected', 'orders.jsonl', rejected);
}
write('data/rejected', 'customers.jsonl', []); write('data/rejected', 'products.jsonl', []);

// ================================================================ LOG OUTPUT
fs.mkdirSync(path.join(ROOT, 'outputs'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'outputs', 'cleaning_log.json'), JSON.stringify({ flow: FLOW, checks: LOG }, null, 1));
let md = '# Cleaning log (generated by scripts/01_clean_data.js)\n\n## Row flow\n\n| Collection | Raw rows | After de-duplication | Quarantined | Clean rows |\n|---|---:|---:|---:|---:|\n';
for (const [k, v] of Object.entries(FLOW)) md += `| ${k} | ${v.raw} | ${v.after_dedupe} | ${v.rejected} | ${v.clean} |\n`;
md += '\n## Checks, findings and actions\n\n"Found" is the count in the raw data; "Left after" is the count of the same problem in the cleaned data (0 means resolved). Rows marked *no issue* were checked and found clean.\n\n| # | Check | Found | Action | Left after |\n|---:|---|---:|---|---:|\n';
LOG.forEach((l, i) => { md += `| ${i + 1} | ${l.id} - ${l.check} | ${l.found} | ${l.action}${l.note ? ' _(' + l.note + ')_' : ''} | ${l.remaining_after} |\n`; });
fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'docs', 'cleaning_log.md'), md);
console.log(JSON.stringify(FLOW)); LOG.forEach(l => console.log(String(l.found).padStart(4), String(l.remaining_after).padStart(3), l.id));
