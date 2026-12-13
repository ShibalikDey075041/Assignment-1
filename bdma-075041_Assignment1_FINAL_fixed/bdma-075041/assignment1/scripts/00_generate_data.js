// 00_generate_data.js  -  reproducible generator for the SYNTHETIC retail-orders dataset.
// Run:  node scripts/00_generate_data.js          (fixed seed => identical output every run)
//
// What one document means
//   customers : one registered shopper
//   products  : one sellable catalogue item
//   orders    : one customer order; the order lines are EMBEDDED in `items`
//
// ALL DATA IS SYNTHETIC. Nothing here comes from a real retailer or real people
// (e-mails use the reserved domain example.com).
//
// Step 1 builds a perfectly consistent "truth" dataset.
// Step 2 deliberately injects documented defects (see DEFECT RULES below) so that the
//        cleaning step has something real to find. Every injected defect is counted in
//        data/raw/generation_manifest.json, which is the answer key used to verify the
//        cleaning log (tools/reconcile.js).
'use strict';
const fs = require('fs');
const path = require('path');

const SEED = 20261207;
const OUT = path.join(__dirname, '..', 'data', 'raw');
const N_CUST = 300, N_ORD = 1500;
const EXTRACT_DATE = new Date('2026-11-30T23:59:59Z');   // "data pulled on" date; later dates are impossible

function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = rng(SEED);
const int = (a, b) => a + Math.floor(R() * (b - a + 1));
const pick = a => a[Math.floor(R() * a.length)];
const wpick = pairs => { let x = R() * pairs.reduce((s, p) => s + p[1], 0); for (const [v, w] of pairs) { if ((x -= w) < 0) return v; } return pairs[0][0]; };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pad = (n, w) => String(n).padStart(w, '0');
const r2 = x => Math.round(x * 100) / 100;
const DAY = 86400000;

// ---------------------------------------------------------------- 1. TRUTH DATA
const CITIES = [['Delhi', 'Delhi'], ['Mumbai', 'Maharashtra'], ['Bengaluru', 'Karnataka'], ['Chennai', 'Tamil Nadu'],
['Hyderabad', 'Telangana'], ['Pune', 'Maharashtra'], ['Kolkata', 'West Bengal'], ['Gurugram', 'Haryana']];
const FIRST = ['Aarav', 'Ananya', 'Rohan', 'Isha', 'Vikram', 'Meera', 'Kabir', 'Diya', 'Arjun', 'Sana', 'Neel', 'Tara', 'Rahul', 'Priya', 'Karan', 'Zoya', 'Dev', 'Nisha', 'Imran', 'Pooja'];
const LAST = ['Sharma', 'Verma', 'Iyer', 'Reddy', 'Khan', 'Das', 'Mehta', 'Nair', 'Gupta', 'Bose', 'Singh', 'Patel', 'Joshi', 'Menon', 'Kapoor', 'Rao', 'Chopra', 'Sen', 'Malik', 'Bhat'];

const customers = [];
for (let i = 1; i <= N_CUST; i++) {
  const f = pick(FIRST), l = pick(LAST), [city, state] = pick(CITIES);
  const signup = new Date(Date.UTC(2024, 0, 1) + int(0, 910) * DAY);          // 2024-01-01 .. 2026-06-29
  customers.push({
    customer_id: 'C' + pad(i, 4), name: `${f} ${l}`, email: `${f}.${l}${i}@example.com`.toLowerCase(),
    city, state, segment: wpick([['consumer', 80], ['business', 20]]), signup_date: signup
  });
}

const CATALOGUE = {
  'Electronics': { range: [999, 45000], brands: ['Voltix', 'Nuvo', 'Kelmar'], names: ['Wireless Earbuds', 'Bluetooth Speaker', 'Smartwatch', '27in Monitor', 'Mechanical Keyboard', 'Webcam HD', 'Power Bank 20000mAh', 'Tablet 10in'] },
  'Home & Kitchen': { range: [299, 6000], brands: ['Zenith Home', 'Cookwell', 'Aurora'], names: ['Air Fryer', 'Mixer Grinder', 'Non-stick Pan', 'Electric Kettle', 'Vacuum Flask', 'Bedsheet Set', 'LED Desk Lamp', 'Storage Boxes'] },
  'Fashion': { range: [349, 4500], brands: ['UrbanLoom', 'Kestrel', 'Threadly'], names: ['Cotton T-Shirt', 'Slim Jeans', 'Running Shoes', 'Hooded Sweatshirt', 'Leather Belt', 'Backpack 25L', 'Sunglasses', 'Formal Shirt'] },
  'Grocery': { range: [49, 900], brands: ['FreshLeaf', 'Harvest Co', 'PureDaily'], names: ['Basmati Rice 5kg', 'Cold Pressed Oil 1L', 'Green Tea 100 bags', 'Almonds 500g', 'Instant Oats 1kg', 'Ground Coffee 250g', 'Honey 500g', 'Pasta 500g'] },
  'Beauty': { range: [99, 2500], brands: ['Glowra', 'Velvet Co', 'Pureskin'], names: ['Face Wash', 'Sunscreen SPF50', 'Shampoo 340ml', 'Moisturiser', 'Lip Balm', 'Hair Serum', 'Body Lotion', 'Perfume 50ml'] }
};
const products = []; let pn = 1;
for (const [category, c] of Object.entries(CATALOGUE)) {
  for (const name of c.names) {
    products.push({
      product_id: 'P' + pad(pn++, 3), name, category, brand: pick(c.brands),
      unit_price: r2(c.range[0] + R() * (c.range[1] - c.range[0])) | 0 || c.range[0],
      stock_qty: int(0, 500), is_active: R() < 0.92
    });
  }
}
const prodById = Object.fromEntries(products.map(p => [p.product_id, p]));
const bizIds = customers.filter(c => c.segment === 'business').map(c => c.customer_id);
const custById = Object.fromEntries(customers.map(c => [c.customer_id, c]));

const STATUS = [['Delivered', 70], ['Shipped', 10], ['Cancelled', 8], ['Returned', 7], ['Pending', 5]];
const PAY = [['UPI', 45], ['Card', 30], ['COD', 15], ['NetBanking', 10]];
const lineTotal = it => it.quantity * it.unit_price * (1 - it.discount_pct / 100);
const orders = [];
for (let i = 1; i <= N_ORD; i++) {
  const cid = R() < 0.42 ? pick(bizIds) : pick(customers).customer_id;      // business customers order more often
  const cust = custById[cid], biz = cust.segment === 'business';
  const span = Math.floor((EXTRACT_DATE - cust.signup_date) / DAY);
  const when = new Date(cust.signup_date.getTime() + int(1, span) * DAY + int(8 * 60, 22 * 60) * 60000);
  const items = shuffle(products).slice(0, wpick([[1, 35], [2, 30], [3, 20], [4, 10], [5, 5]])).map(p => ({
    product_id: p.product_id,
    quantity: biz ? wpick([[1, 30], [2, 25], [3, 20], [5, 15], [10, 10]]) : wpick([[1, 60], [2, 25], [3, 10], [4, 5]]),
    unit_price: p.unit_price, discount_pct: pick([0, 0, 0, 5, 10, 15, 20])
  }));
  orders.push({
    order_id: 'O' + pad(i, 5), customer_id: cid, order_date: when, status: wpick(STATUS), payment_method: wpick(PAY),
    items, shipping_city: R() < 0.85 ? cust.city : pick(CITIES)[0], total_amount: r2(items.reduce((s, it) => s + lineTotal(it), 0))
  });
}
// Legitimate extreme values: 5 bulk business orders. They are NOT defects and must survive cleaning.
const outlierIdx = shuffle(orders.map((o, i) => i).filter(i => custById[orders[i].customer_id].segment === 'business')).slice(0, 5);
for (const i of outlierIdx) {
  const o = orders[i], g = products.filter(p => p.category === 'Grocery');
  o.items[0] = { product_id: pick(g).product_id, quantity: int(80, 120), unit_price: 0, discount_pct: 10 };
  o.items[0].unit_price = prodById[o.items[0].product_id].unit_price;
  o.total_amount = r2(o.items.reduce((s, it) => s + lineTotal(it), 0));
}
const outlierOrderIds = outlierIdx.map(i => orders[i].order_id);

// ---------------------------------------------------------------- 2. DEFECT INJECTION
// DEFECT RULES (counts are exact; the same record never receives two defects, except duplicates which copy untouched rows)
const M = { seed: SEED, extract_date: EXTRACT_DATE.toISOString(), truth_rows: { customers: N_CUST, products: products.length, orders: N_ORD }, injected: {}, ids: {}, legit_outliers: outlierOrderIds };
const note = (key, ids) => { M.injected[key] = ids.length; M.ids[key] = ids; };
const dmy = d => `${pad(d.getUTCDate(), 2)}/${pad(d.getUTCMonth() + 1, 2)}/${pad(d.getUTCFullYear(), 4)}`;
const ymd = d => d.toISOString().slice(0, 10);

// ---- customers
const rawCust = customers.map(c => ({ ...c, signup_date: ymd(c.signup_date) }));
{
  const idx = shuffle(rawCust.map((_, i) => i)); let p = 0; const take = n => idx.slice(p, p += n);
  const dupSrc = take(8), noMail = take(15), cityVar = take(25), dateFmt = take(20), segVar = take(12);
  noMail.forEach((i, k) => { if (k < 9) delete rawCust[i].email; else rawCust[i].email = ''; });
  const CITY_VARIANTS = { Delhi: ['DELHI', 'delhi', 'New Delhi'], Mumbai: ['mumbai', ' Mumbai ', 'MUMBAI'], Bengaluru: ['Bangalore', 'bangalore', 'BENGALURU'], Chennai: ['chennai', 'CHENNAI'], Hyderabad: ['hyderabad', 'Hyderbad'], Pune: ['pune', 'PUNE'], Kolkata: ['kolkata', 'KOLKATA'], Gurugram: ['Gurgaon', 'gurugram'] };
  cityVar.forEach(i => { rawCust[i].city = pick(CITY_VARIANTS[rawCust[i].city]); });
  dateFmt.forEach(i => { rawCust[i].signup_date = dmy(customers[i].signup_date); });
  segVar.forEach(i => { rawCust[i].segment = pick(rawCust[i].segment === 'consumer' ? ['Consumer', 'consumer ', 'CONSUMER'] : ['Business', 'BUSINESS', ' business']); });
  note('customers.duplicate_rows', dupSrc.map(i => rawCust[i].customer_id)); dupSrc.forEach(i => rawCust.push(JSON.parse(JSON.stringify(rawCust[i]))));
  note('customers.missing_email', noMail.map(i => rawCust[i].customer_id));
  note('customers.city_variants', cityVar.map(i => rawCust[i].customer_id));
  note('customers.date_format_dmy', dateFmt.map(i => rawCust[i].customer_id));
  note('customers.segment_variants', segVar.map(i => rawCust[i].customer_id));
}

// ---- products
const rawProd = products.map(p => ({ ...p }));
{
  const idx = shuffle(rawProd.map((_, i) => i)); let p = 0; const take = n => idx.slice(p, p += n);
  const dupSrc = take(2), catVar = take(6), priceStr = take(3), priceBad = take(1), stockBad = take(2);
  const CAT_VARIANTS = { 'Electronics': ['electronics', 'ELECTRONICS ', 'Electroncis'], 'Home & Kitchen': ['Home and Kitchen', 'home & kitchen'], 'Fashion': ['fashion', 'Fashon'], 'Grocery': ['grocery', 'GROCERY'], 'Beauty': ['beauty', 'Beuaty'] };
  catVar.forEach(i => { rawProd[i].category = pick(CAT_VARIANTS[rawProd[i].category]); });
  priceStr.forEach(i => { rawProd[i].unit_price = rawProd[i].unit_price.toFixed(2); });
  priceBad.forEach(i => { rawProd[i].unit_price = pick([0, -499]); });
  stockBad.forEach(i => { rawProd[i].stock_qty = -int(1, 40); });
  note('products.duplicate_rows', dupSrc.map(i => rawProd[i].product_id)); dupSrc.forEach(i => rawProd.push(JSON.parse(JSON.stringify(rawProd[i]))));
  note('products.category_variants', catVar.map(i => rawProd[i].product_id));
  note('products.price_as_string', priceStr.map(i => rawProd[i].product_id));
  note('products.price_not_positive', priceBad.map(i => rawProd[i].product_id));
  note('products.stock_negative', stockBad.map(i => rawProd[i].product_id));
}

// ---- orders
const rawOrd = orders.map(o => ({ ...o, order_date: o.order_date.toISOString(), items: o.items.map(x => ({ ...x })) }));
{
  const outl = new Set(outlierIdx);
  const idx = shuffle(rawOrd.map((_, i) => i).filter(i => !outl.has(i))); let p = 0; const take = n => idx.slice(p, p += n);
  const dupSrc = take(30), dateFmt = take(120), future = take(10), qtyStr = take(40), priceStr = take(25), statusVar = take(60),
    payVar = take(70), qtyBad = take(12), discBad = take(8), custBroken = take(18), prodBroken = take(14), totalBad = take(35),
    noCust = take(6), noDate = take(6);
  const ids = a => a.map(i => rawOrd[i].order_id);
  dateFmt.forEach(i => { rawOrd[i].order_date = dmy(new Date(rawOrd[i].order_date)); });
  future.forEach(i => { rawOrd[i].order_date = '2027-' + rawOrd[i].order_date.slice(5); });
  qtyStr.forEach(i => rawOrd[i].items.forEach(it => { it.quantity = String(it.quantity); }));
  priceStr.forEach(i => rawOrd[i].items.forEach(it => { it.unit_price = it.unit_price.toFixed(2); }));
  const SV = { Delivered: ['delivered', 'DELIVERED', 'Delivred'], Shipped: [' Shipped', 'shipped'], Cancelled: ['cancelled', 'Canceled'], Returned: ['returned', 'RETURNED'], Pending: ['pending ', 'PENDING'] };
  statusVar.forEach(i => { rawOrd[i].status = pick(SV[rawOrd[i].status]); });
  const PV = { UPI: ['upi', 'Upi', 'UPI '], Card: ['card', 'CARD'], COD: ['cod', 'C.O.D'], NetBanking: ['Net Banking', 'netbanking'] };
  payVar.forEach(i => { rawOrd[i].payment_method = pick(PV[rawOrd[i].payment_method]); });
  qtyBad.forEach(i => { pick(rawOrd[i].items).quantity = pick([0, -1, -2]); });
  discBad.forEach(i => { pick(rawOrd[i].items).discount_pct = pick([150, 120, -10]); });
  custBroken.forEach(i => { rawOrd[i].customer_id = 'C9' + pad(int(1, 999), 3); });
  prodBroken.forEach(i => { pick(rawOrd[i].items).product_id = 'P9' + int(10, 99); });
  totalBad.forEach(i => { rawOrd[i].total_amount = r2(rawOrd[i].total_amount + int(50, 500)); });
  noCust.forEach((i, k) => { if (k < 3) delete rawOrd[i].customer_id; else rawOrd[i].customer_id = null; });
  noDate.forEach((i, k) => { if (k < 3) delete rawOrd[i].order_date; else rawOrd[i].order_date = null; });
  note('orders.duplicate_rows', ids(dupSrc)); dupSrc.forEach(i => rawOrd.push(JSON.parse(JSON.stringify(rawOrd[i]))));
  note('orders.date_format_dmy', ids(dateFmt)); note('orders.future_date', ids(future));
  note('orders.quantity_as_string', ids(qtyStr)); note('orders.price_as_string', ids(priceStr));
  note('orders.status_variants', ids(statusVar)); note('orders.payment_variants', ids(payVar));
  note('orders.quantity_not_positive', ids(qtyBad)); note('orders.discount_out_of_range', ids(discBad));
  note('orders.unknown_customer', ids(custBroken)); note('orders.unknown_product', ids(prodBroken));
  note('orders.total_mismatch', ids(totalBad));
  note('orders.missing_customer_id', ids(noCust)); note('orders.missing_order_date', ids(noDate));
}

// ---------------------------------------------------------------- 3. WRITE
fs.mkdirSync(OUT, { recursive: true });
const jsonl = rows => rows.map(r => JSON.stringify(r)).join('\n') + '\n';
fs.writeFileSync(path.join(OUT, 'customers.jsonl'), jsonl(rawCust));
fs.writeFileSync(path.join(OUT, 'products.jsonl'), jsonl(rawProd));
fs.writeFileSync(path.join(OUT, 'orders.jsonl'), jsonl(rawOrd));
M.raw_rows = { customers: rawCust.length, products: rawProd.length, orders: rawOrd.length };
fs.writeFileSync(path.join(OUT, 'generation_manifest.json'), JSON.stringify(M, null, 1));
console.log('raw rows:', M.raw_rows);
console.log('injected defects:', M.injected);
console.log('legitimate bulk outliers kept:', outlierOrderIds.join(', '));
