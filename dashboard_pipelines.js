// Read-only MongoDB aggregation pipelines corresponding to the live Atlas charts.
// Use only the expected assignment database; never run against the RBI project.
if (db.getName() !== "retail_orders") throw new Error("Connect to retail_orders only.");
const orders = db.getCollection("orders");
const net = {$match:{status:{$nin:["Cancelled","Returned"]}}};
function show(title, pipeline) { print("\n"+title); printjson(orders.aggregate(pipeline).toArray()); }
show("Total clean orders", [{$count:"orders"}]);
show("Order status", [{$group:{_id:"$status",orders:{$sum:1}}},{$sort:{orders:-1}}]);
show("Net order sales (INR)", [net,{$group:{_id:null,net_sales:{$sum:"$total_amount"}}}]);
show("Top ten product IDs by net item sales", [net,{$unwind:"$items"},{$group:{_id:"$items.product_id",net_sales:{$sum:{$multiply:["$items.quantity","$items.unit_price",{$subtract:[1,{$divide:[{$ifNull:["$items.discount_pct",0]},100]}]}]}}}},{$sort:{net_sales:-1}},{$limit:10}]);
show("Net order sales by shipping city", [net,{$group:{_id:"$shipping_city",net_sales:{$sum:"$total_amount"}}},{$sort:{net_sales:-1}}]);
show("Monthly net sales", [net,{$group:{_id:{$dateToString:{format:"%Y-%m",date:"$order_date"}},net_sales:{$sum:"$total_amount"}}},{$sort:{_id:1}}]);
show("Payment method mix", [{$group:{_id:"$payment_method",orders:{$sum:1}}},{$sort:{orders:-1}}]);
