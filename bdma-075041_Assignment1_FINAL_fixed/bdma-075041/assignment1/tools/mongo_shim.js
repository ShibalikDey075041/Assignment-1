// mongo_shim.js - runs the *unmodified* mongosh scripts in scripts/ against an in-memory MongoDB-query-language
// engine (the open-source `mingo` library) when no MongoDB server is available.
//   Usage: node tools/mongo_shim.js            -> executes the whole pipeline, writes outputs/*.txt
// IMPORTANT: this is NOT a MongoDB server. Query/aggregation semantics come from mingo; $jsonSchema validation is
// a small emulator written here (see validate()). Re-run the same scripts on real MongoDB (README) for server-verified output.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { Query, Aggregator } = require('mingo');
const ROOT = path.join(__dirname, '..');

// ---------- $jsonSchema subset: bsonType, required, properties, enum, pattern, minimum, maximum, exclusiveMinimum, minItems, items
function bsonTypeOf(v) {
  if (v === null) return 'null'; if (v instanceof Date) return 'date'; if (Array.isArray(v)) return 'array';
  if (typeof v === 'number') return 'number'; if (typeof v === 'string') return 'string'; if (typeof v === 'boolean') return 'bool';
  return typeof v === 'object' ? 'object' : 'other';
}
function validate(s, v) {
  if (s.bsonType) { const want = [].concat(s.bsonType), t = bsonTypeOf(v); if (!want.some(w => w === t || (w === 'int' && t === 'number' && Number.isInteger(v)) || (w === 'double' && t === 'number') || (w === 'bool' && t === 'bool'))) return false; }
  if (s.enum && !s.enum.includes(v)) return false;
  if (s.pattern && typeof v === 'string' && !new RegExp(s.pattern).test(v)) return false;
  if (typeof v === 'number') { if (s.minimum !== undefined && v < s.minimum) return false; if (s.maximum !== undefined && v > s.maximum) return false; if (s.exclusiveMinimum && s.minimum !== undefined && v <= s.minimum) return false; }
  if (Array.isArray(v)) { if (s.minItems !== undefined && v.length < s.minItems) return false; if (s.items && !v.every(x => validate(s.items, x))) return false; }
  if (bsonTypeOf(v) === 'object') {
    for (const r of s.required || []) if (!(r in v)) return false;
    for (const [k, sub] of Object.entries(s.properties || {})) if (k in v && !validate(sub, v[k])) return false;
    if (s.additionalProperties === false) for (const k of Object.keys(v)) if (!(s.properties || {})[k]) return false;
  }
  return true;
}
const jsonSchemaValidator = s => doc => validate(s, doc);

// ---------- tiny db / collection
const store = {}, meta = {};
const resolver = name => (store[name] || []);
const opts = { collectionResolver: resolver, jsonSchemaValidator };
class Cursor {
  constructor(docs, q, proj) { this.c = new Query(q || {}, opts).find(docs, proj || {}); }
  sort(s) { this.c = this.c.sort(s); return this; } limit(n) { this.c = this.c.limit(n); return this; } skip(n) { this.c = this.c.skip(n); return this; }
  toArray() { return this.c.all(); } forEach(f) { this.toArray().forEach(f); } count() { return this.toArray().length; }
}
class Collection {
  constructor(n) { this.n = n; store[n] = store[n] || []; meta[n] = meta[n] || { indexes: [] }; }
  get docs() { return store[this.n]; }
  find(q, p) { return new Cursor(this.docs, q, p); } findOne(q, p) { return this.find(q, p).limit(1).toArray()[0] || null; }
  countDocuments(q) { return new Query(q || {}, opts).find(this.docs).all().length; }
  estimatedDocumentCount() { return this.docs.length; }
  aggregate(p) { const docs = this.docs; return { toArray: () => new Aggregator(p, opts).run(docs) }; }
  distinct(f, q) { const out = new Set(); new Query(q || {}, opts).find(this.docs).all().forEach(d => { const v = f.split('.').reduce((a, k) => (a == null ? a : a[k]), d); if (v !== undefined) out.add(v); }); return [...out]; }
  createIndex(spec, o) { meta[this.n].indexes.push({ spec, o }); return Object.keys(spec).map(k => `${k}_${spec[k]}`).join('_'); }
  getIndexes() { return [{ key: { _id: 1 }, name: '_id_' }].concat(meta[this.n].indexes.map(i => ({ key: i.spec, name: Object.keys(i.spec).map(k => `${k}_${i.spec[k]}`).join('_'), ...(i.o || {}) }))); }
  _check(d) {
    const v = meta[this.n].validator; if (v && !validate(v.$jsonSchema, d)) { const e = new Error('MongoServerError: Document failed validation'); e.code = 121; throw e; }
    if (store[this.n].some(x => x._id === d._id)) { const e = new Error(`MongoServerError: E11000 duplicate key error collection: ${this.n} index: _id_ dup key: { _id: ${JSON.stringify(d._id)} }`); e.code = 11000; throw e; }
  }
  insertOne(d) { d = { ...d }; if (d._id === undefined) d._id = 'oid' + (store[this.n].length + 1); this._check(d); store[this.n].push(d); return { acknowledged: true, insertedId: d._id }; }
  insertMany(a) { a.forEach(d => this.insertOne(d)); return { acknowledged: true, insertedCount: a.length }; }
  deleteMany(q) { const hit = new Set(new Query(q || {}, opts).find(this.docs).all()); const before = this.docs.length; store[this.n] = this.docs.filter(d => !hit.has(d)); return { acknowledged: true, deletedCount: before - store[this.n].length }; }
  drop() { delete store[this.n]; delete meta[this.n]; return true; }
}
const db = new Proxy({
  getCollection: n => new Collection(n), getName: () => 'retail_orders',
  createCollection(n, o) { store[n] = []; meta[n] = { indexes: [], validator: o && o.validator }; return { ok: 1 }; },
  getCollectionNames: () => Object.keys(store).sort(),
  getCollectionInfos: (f) => Object.keys(store).filter(n => !f || f.name === n).map(n => ({ name: n, options: meta[n].validator ? { validator: meta[n].validator } : {} })),
}, { get: (t, k) => (k in t ? t[k] : (typeof k === 'string' ? new Collection(k) : undefined)) });

// ---------- output helpers (shell-like)
function show(v) {
  const s = JSON.stringify(v, function (k, x) { return this[k] instanceof Date ? '__ISO__' + this[k].toISOString() : x; }, 2);
  return (s === undefined ? 'undefined' : s).replace(/"__ISO__([^"]*)"/g, 'ISODate("$1")');
}
let OUT = [];
const g = { db, ISODate: s => new Date(s), print: (...a) => OUT.push(a.map(x => (typeof x === 'string' ? x : show(x))).join(' ')), printjson: x => OUT.push(show(x)), console: { log: (...a) => g.print(...a) } };
function runScript(file) {
  OUT = [];
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'scripts', file), 'utf8'), { ...g, Math, JSON, Date, Number, String, Object, Array, Set, RegExp, parseInt, parseFloat, isNaN }, { filename: file });
  const t = OUT.join('\n') + '\n'; fs.writeFileSync(path.join(ROOT, 'outputs', file.replace(/\.js$/, '.txt')), t); return t;
}
// ---------- emulate `mongoimport --file ... --collection ...` (honours validators like the real tool: bad docs are rejected and counted)
function mongoimport(collection, file) {
  const raw = fs.readFileSync(path.join(ROOT, file), 'utf8').trim().split('\n').filter(Boolean);
  const rev = (k, v) => (v && typeof v === 'object' && !Array.isArray(v) && '$date' in v ? new Date(v.$date) : v);
  const c = new Collection(collection); let ok = 0, fail = 0, i = 0;
  const before = store[collection].length;
  for (const line of raw) { const d = JSON.parse(line, rev); if (d._id === undefined) d._id = `${collection}#${++i}`; try { c.insertOne(d); ok++; } catch (e) { fail++; } }
  return `${collection}: ${ok} document(s) imported successfully. ${fail} document(s) failed to import.  [${file}]`;
}
module.exports = { runScript, mongoimport, db, store };

if (require.main === module) {
  fs.mkdirSync(path.join(ROOT, 'outputs'), { recursive: true });
  const log = [];
  runScript('02_create_collections.js');
  const imp = [['raw_customers', 'data/raw/customers.jsonl'], ['raw_products', 'data/raw/products.jsonl'], ['raw_orders', 'data/raw/orders.jsonl'],
  ['customers', 'data/clean/customers.jsonl'], ['products', 'data/clean/products.jsonl'], ['orders', 'data/clean/orders.jsonl'], ['rejected_orders', 'data/rejected/orders.jsonl']].map(([c, f]) => mongoimport(c, f));
  fs.writeFileSync(path.join(ROOT, 'outputs', '03_mongoimport.txt'), imp.join('\n') + '\n'); console.log(imp.join('\n'));
  for (const f of ['04_validation_checks.js', '05_queries.js']) { runScript(f); console.log('ran', f); }
}
