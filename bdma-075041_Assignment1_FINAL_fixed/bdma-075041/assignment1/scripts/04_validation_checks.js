// 04_validation_checks.js (mongosh)   Run: mongosh "$MONGODB_URI" --file scripts/04_validation_checks.js
// The SAME checks are run on the raw collections and on the cleaned collections.  A problem should appear in
// "raw" and be 0 in "clean".  Checks whose count must NOT be zero (row counts, legitimate outliers) show their expected value.
const CITIES = ['Delhi', 'Mumbai', 'Bengaluru', 'Chennai', 'Hyderabad', 'Pune', 'Kolkata', 'Gurugram'];
const CATS = ['Electronics', 'Home & Kitchen', 'Fashion', 'Grocery', 'Beauty'];
const STATUS = ['Delivered', 'Shipped', 'Cancelled', 'Returned', 'Pending'];
const PAY = ['UPI', 'Card', 'COD', 'NetBanking'];
const EXTRACT = ISODate('2026-11-30T23:59:59Z');
const n = arr => (arr.length ? arr[0].n : 0);
const absent = f => ({ $or: [{ [f]: { $exists: false } }, { [f]: null }, { [f]: '' }] });

function run(S) {                      // S names the collections and the key field of the stage being checked
  const C = db[S.c], P = db[S.p], O = db[S.o], r = {};
  const dupExtra = (coll, key) => { const x = coll.aggregate([{ $group: { _id: '$' + key, k: { $sum: 1 } } }, { $match: { k: { $gt: 1 } } }, { $group: { _id: null, n: { $sum: { $subtract: ['$k', 1] } } } }]).toArray(); return x.length ? x[0].n : 0; };
  // ---- customers
  r['customers: rows'] = C.countDocuments();
  r['customers: duplicate key rows (extra copies)'] = dupExtra(C, S.ck);
  r['customers: missing/blank email (VALID to be missing)'] = C.countDocuments(absent('email'));
  r['customers: city not in the 8 canonical names'] = C.countDocuments({ city: { $nin: CITIES } });
  r['customers: segment not consumer|business'] = C.countDocuments({ segment: { $nin: ['consumer', 'business'] } });
  r['customers: signup_date is not a Date type'] = C.countDocuments({ signup_date: { $not: { $type: 'date' } } });
  r['customers: signup_date written DD/MM/YYYY'] = C.countDocuments({ signup_date: { $regex: '^[0-9]{2}/[0-9]{2}/[0-9]{4}$' } });
  // ---- products
  r['products: rows'] = P.countDocuments();
  r['products: duplicate key rows (extra copies)'] = dupExtra(P, S.pk);
  r['products: category not in the 5 canonical names'] = P.countDocuments({ category: { $nin: CATS } });
  r['products: unit_price not numeric'] = P.countDocuments({ unit_price: { $not: { $type: 'number' } } });
  r['products: unit_price <= 0'] = P.countDocuments({ unit_price: { $type: 'number', $lte: 0 } });
  r['products: stock_qty < 0'] = P.countDocuments({ stock_qty: { $type: 'number', $lt: 0 } });
  // ---- orders
  r['orders: rows'] = O.countDocuments();
  r['orders: duplicate key rows (extra copies)'] = dupExtra(O, S.ok);
  r['orders: missing customer_id'] = O.countDocuments(absent('customer_id'));
  r['orders: missing order_date'] = O.countDocuments(absent('order_date'));
  r['orders: order_date is not a Date type (includes missing)'] = O.countDocuments({ order_date: { $not: { $type: 'date' } } });
  r['orders: order_date written DD/MM/YYYY'] = O.countDocuments({ order_date: { $regex: '^[0-9]{2}/[0-9]{2}/[0-9]{4}$' } });
  r['orders: order_date after extract date (future)'] = S.stage === 'raw' ? O.countDocuments({ order_date: { $regex: '^20(2[7-9]|[3-9][0-9])-' } }) : O.countDocuments({ order_date: { $gt: EXTRACT } });
  r['orders: status not in allowed list'] = O.countDocuments({ status: { $nin: STATUS } });
  r['orders: payment_method not in allowed list'] = O.countDocuments({ payment_method: { $nin: PAY } });
  r['orders: a line quantity stored as text'] = O.countDocuments({ items: { $elemMatch: { quantity: { $type: 'string' } } } });
  r['orders: a line unit_price stored as text'] = O.countDocuments({ items: { $elemMatch: { unit_price: { $type: 'string' } } } });
  r['orders: a line quantity <= 0'] = O.countDocuments({ items: { $elemMatch: { quantity: { $type: 'number', $lte: 0 } } } });
  r['orders: a line discount_pct outside 0-90'] = O.countDocuments({ items: { $elemMatch: { $or: [{ discount_pct: { $lt: 0 } }, { discount_pct: { $gt: 90 } }] } } });
  r['orders: customer_id not found in customers'] = n(O.aggregate([{ $match: { customer_id: { $type: 'string' } } }, { $lookup: { from: S.c, localField: 'customer_id', foreignField: S.ck, as: 'm' } }, { $match: { m: { $size: 0 } } }, { $count: 'n' }]).toArray());
  r['orders: a line product_id not found in products'] = n(O.aggregate([{ $unwind: '$items' }, { $lookup: { from: S.p, localField: 'items.product_id', foreignField: S.pk, as: 'm' } }, { $match: { m: { $size: 0 } } }, { $group: { _id: '$' + S.ok } }, { $count: 'n' }]).toArray());
  r['orders: total_amount != sum of its lines'] = n(O.aggregate([
    { $addFields: { calc: { $reduce: { input: '$items', initialValue: 0, in: { $add: ['$$value', { $multiply: [{ $toDouble: '$$this.quantity' }, { $toDouble: '$$this.unit_price' }, { $subtract: [1, { $divide: [{ $toDouble: '$$this.discount_pct' }, 100] }] }] }] } } } } },
    { $match: { $expr: { $gt: [{ $abs: { $subtract: ['$calc', '$total_amount'] } }, 0.01] } } }, { $count: 'n' }]).toArray());
  r['orders: extreme line quantity >= 50 (investigated, KEEP)'] = O.countDocuments({ items: { $elemMatch: { quantity: { $type: 'number', $gte: 50 } } } });
  return r;
}

const raw = run({ stage: 'raw', c: 'raw_customers', p: 'raw_products', o: 'raw_orders', ck: 'customer_id', pk: 'product_id', ok: 'order_id' });
const clean = run({ stage: 'clean', c: 'customers', p: 'products', o: 'orders', ck: '_id', pk: '_id', ok: '_id' });
// rows that are SUPPOSED to be non-zero after cleaning
const EXPECT_CLEAN = { 'customers: rows': 300, 'products: rows': 40, 'orders: rows': 1426, 'orders: extreme line quantity >= 50 (investigated, KEEP)': 5, 'customers: missing/blank email (VALID to be missing)': 'n/a' };

print('CHECK'.padEnd(62) + 'RAW'.padStart(7) + 'CLEAN'.padStart(8) + '  RESULT');
print('-'.repeat(88));
let failures = 0;
Object.keys(raw).forEach(k => {
  const want = k in EXPECT_CLEAN ? EXPECT_CLEAN[k] : 0;
  const ok = want === 'n/a' ? true : clean[k] === want;
  if (!ok) failures++;
  const note = want === 'n/a' ? 'ok (null is allowed)' : (ok ? 'ok' + (want === 0 ? '' : ' (expected ' + want + ')') : 'FAIL (expected ' + want + ')');
  print(k.padEnd(62) + String(raw[k]).padStart(7) + String(clean[k]).padStart(8) + '  ' + note);
});
print('-'.repeat(88));
print(failures === 0 ? 'All checks passed on the cleaned collections.' : failures + ' check(s) FAILED on the cleaned collections.');

print('\nDistinct values, raw vs clean (category / status / payment / city / segment):');
[['products', 'category'], ['orders', 'status'], ['orders', 'payment_method'], ['customers', 'city'], ['customers', 'segment']].forEach(([c, f]) => {
  print('  ' + (c + '.' + f).padEnd(26) + 'raw: ' + String(db['raw_' + c].distinct(f).length).padStart(2) + ' distinct   clean: ' + String(db[c].distinct(f).length).padStart(2) + ' distinct');
});
print('\nRaw category spellings found:'); printjson(db.raw_products.distinct('category').sort());

print('\nBusiness rule checked with a join: customers with no orders (informational, not an error):');
printjson({ customers_without_orders: n(db.customers.aggregate([{ $lookup: { from: 'orders', localField: '_id', foreignField: 'customer_id', as: 'o' } }, { $match: { o: { $size: 0 } } }, { $count: 'n' }]).toArray()) });

print('\nQuarantine (rejected_orders) by reason - nothing was silently dropped:');
printjson(db.rejected_orders.aggregate([{ $group: { _id: '$reason', orders: { $sum: 1 } } }, { $sort: { orders: -1 } }]).toArray());
print('Quarantined total: ' + db.rejected_orders.countDocuments() + '  | raw rows 1530 - 30 duplicates - ' + db.rejected_orders.countDocuments() + ' quarantined = ' + (1530 - 30 - db.rejected_orders.countDocuments()) + ' clean orders (collection holds ' + db.orders.countDocuments() + ').');

print('\nInvestigating the outliers (quantity >= 50): who ordered them?');
printjson(db.orders.aggregate([
  { $match: { items: { $elemMatch: { quantity: { $gte: 50 } } } } },
  { $lookup: { from: 'customers', localField: 'customer_id', foreignField: '_id', as: 'cust' } }, { $unwind: '$cust' },
  { $project: { _id: 1, segment: '$cust.segment', big_lines: { $filter: { input: '$items', as: 'i', cond: { $gte: ['$$i.quantity', 50] } } }, total_amount: 1 } }, { $sort: { _id: 1 } }]).toArray());
