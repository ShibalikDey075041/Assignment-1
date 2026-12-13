// 02_create_collections.js  (mongosh)   Run: mongosh "$MONGODB_URI" --file scripts/02_create_collections.js
// Creates the database objects.  Design: customers / products / orders are REFERENCED by id; order lines are EMBEDDED in orders.
//  - raw_*            : landing collections for the dirty data, NO validation (we want to load and inspect problems)
//  - customers, products, orders : the cleaned model, protected by $jsonSchema validators (strict, action=error)
//  - rejected_orders  : quarantine collection, no validation
// Re-runnable: every collection is dropped first.
const CITIES = ['Delhi', 'Mumbai', 'Bengaluru', 'Chennai', 'Hyderabad', 'Pune', 'Kolkata', 'Gurugram'];

const customerSchema = {
  bsonType: 'object', required: ['_id', 'name', 'city', 'state', 'segment', 'signup_date'],
  properties: {
    _id: { bsonType: 'string', pattern: '^C[0-9]{4}$' },
    name: { bsonType: 'string' },
    email: { bsonType: ['string', 'null'], pattern: '^[^@ ]+@[^@ ]+$' },          // optional: may be null
    city: { enum: CITIES }, state: { bsonType: 'string' },
    segment: { enum: ['consumer', 'business'] },
    signup_date: { bsonType: 'date' }
  }
};
const productSchema = {
  bsonType: 'object', required: ['_id', 'name', 'category', 'brand', 'unit_price', 'is_active'],
  properties: {
    _id: { bsonType: 'string', pattern: '^P[0-9]{3}$' },
    name: { bsonType: 'string' }, brand: { bsonType: 'string' },
    category: { enum: ['Electronics', 'Home & Kitchen', 'Fashion', 'Grocery', 'Beauty'] },
    unit_price: { bsonType: 'number', minimum: 0, exclusiveMinimum: true },
    stock_qty: { bsonType: ['number', 'null'], minimum: 0 },                       // optional: null = unknown
    is_active: { bsonType: 'bool' }
  }
};
const orderSchema = {
  bsonType: 'object', required: ['_id', 'customer_id', 'order_date', 'status', 'payment_method', 'items', 'shipping_city', 'total_amount'],
  properties: {
    _id: { bsonType: 'string', pattern: '^O[0-9]{5}$' },
    customer_id: { bsonType: 'string', pattern: '^C[0-9]{4}$' },
    order_date: { bsonType: 'date' },
    status: { enum: ['Delivered', 'Shipped', 'Cancelled', 'Returned', 'Pending'] },
    payment_method: { enum: ['UPI', 'Card', 'COD', 'NetBanking'] },
    shipping_city: { enum: CITIES },
    total_amount: { bsonType: 'number', minimum: 0 },
    items: {
      bsonType: 'array', minItems: 1,
      items: {
        bsonType: 'object', required: ['product_id', 'quantity', 'unit_price', 'discount_pct'],
        properties: {
          product_id: { bsonType: 'string', pattern: '^P[0-9]{3}$' },
          quantity: { bsonType: 'number', minimum: 1 },
          unit_price: { bsonType: 'number', minimum: 0, exclusiveMinimum: true },
          discount_pct: { bsonType: 'number', minimum: 0, maximum: 90 }
        }
      }
    }
  }
};

['raw_customers', 'raw_products', 'raw_orders', 'customers', 'products', 'orders', 'rejected_orders', 'scratch_customers']
  .forEach(n => db.getCollection(n).drop());
['raw_customers', 'raw_products', 'raw_orders', 'rejected_orders'].forEach(n => db.createCollection(n));
db.createCollection('customers', { validator: { $jsonSchema: customerSchema }, validationLevel: 'strict', validationAction: 'error' });
db.createCollection('products', { validator: { $jsonSchema: productSchema }, validationLevel: 'strict', validationAction: 'error' });
db.createCollection('orders', { validator: { $jsonSchema: orderSchema }, validationLevel: 'strict', validationAction: 'error' });

// indexes that support the relationship queries (orders -> customers, order lines -> products, time filters)
db.orders.createIndex({ customer_id: 1, order_date: -1 });
db.orders.createIndex({ 'items.product_id': 1 });
db.orders.createIndex({ status: 1 });
db.customers.createIndex({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } });   // unique only where an e-mail exists
db.products.createIndex({ category: 1 });

print('Collections now present:'); printjson(db.getCollectionNames());

// ---- insertOne / insertMany demonstration on a scratch collection that has the same validator as `customers`
db.createCollection('scratch_customers', { validator: { $jsonSchema: customerSchema }, validationAction: 'error' });
const ok = db.scratch_customers.insertOne({ _id: 'C9001', name: 'Demo Person', email: null, city: 'Pune', state: 'Maharashtra', segment: 'consumer', signup_date: ISODate('2026-01-15T00:00:00Z') });
print('insertOne (valid document)  ->'); printjson(ok);
try { db.scratch_customers.insertOne({ _id: 'C9002', name: 'Bad Row', city: 'pune', state: 'Maharashtra', segment: 'VIP', signup_date: '15/01/2026' }); print('UNEXPECTED: bad document accepted'); }
catch (e) { print('insertOne (invalid: city lower-case, segment VIP, date as text) ->', e.message, '(code ' + e.code + ')'); }
try { db.scratch_customers.insertOne({ _id: 'C9001', name: 'Duplicate Id', city: 'Pune', state: 'Maharashtra', segment: 'consumer', signup_date: ISODate('2026-02-01T00:00:00Z') }); print('UNEXPECTED: duplicate _id accepted'); }
catch (e) { print('insertOne (duplicate _id) ->', e.message); }
const many = db.scratch_customers.insertMany([
  { _id: 'C9003', name: 'Batch One', email: 'one@example.com', city: 'Delhi', state: 'Delhi', segment: 'business', signup_date: ISODate('2026-03-01T00:00:00Z') },
  { _id: 'C9004', name: 'Batch Two', email: null, city: 'Chennai', state: 'Tamil Nadu', segment: 'consumer', signup_date: ISODate('2026-03-02T00:00:00Z') }]);
print('insertMany (2 valid documents) ->'); printjson(many);
print('scratch_customers now holds', db.scratch_customers.countDocuments(), 'documents; dropping it.');
db.scratch_customers.drop();
