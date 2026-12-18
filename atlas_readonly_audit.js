// Read-only verification. Execute only against retail_orders.
// No inserts, updates, deletes, collection creation, index creation or $out/$merge.
if (db.getName() !== "retail_orders") throw new Error("Wrong database; aborting without changes.");
const expected = {
  "customers": 300,
  "products": 40,
  "orders": 1426,
  "raw_customers": 308,
  "raw_products": 42,
  "raw_orders": 1530,
  "rejected_orders": 74
};
for (const [name,want] of Object.entries(expected)) {
 const c=db.getCollection(name); const actual=c.countDocuments({});
 printjson({collection:name,exportCount:want,serverCount:actual,match:actual===want,indexes:c.getIndexes().map(i=>i.name)});
}
printjson(db.orders.aggregate([{$group:{_id:"$status",orders:{$sum:1}}},{$sort:{orders:-1}}]).toArray());
// Non-cancelled/non-returned order value, delivered-only separately
printjson(db.orders.aggregate([
 {$group:{_id:null,all:{$sum:"$total_amount"},
 kept:{$sum:{$cond:[{$in:["$status",["Cancelled","Returned"]]},0,"$total_amount"]}},
 delivered:{$sum:{$cond:[{$eq:["$status","Delivered"]},"$total_amount",0]}}}},
 {$project:{_id:0,all:{$round:["$all",2]},kept:{$round:["$kept",2]},delivered:{$round:["$delivered",2]}}}
]).toArray());
