// 05_queries.js (mongosh)   Run: mongosh "$MONGODB_URI" --file scripts/05_queries.js
// MongoDB basics on the CLEANED model: counts, filters, projections, sorting, embedded-array queries and relationship-aware
// ($lookup) queries.  "Net sales" below = orders whose status is not Cancelled or Returned.
const H = t => print('\n=== ' + t + ' ===');
const NET = { status: { $nin: ['Cancelled', 'Returned'] } };

H('Q1  Counts per collection');
printjson({ customers: db.customers.countDocuments(), products: db.products.countDocuments(), orders: db.orders.countDocuments(), order_lines_embedded: db.orders.aggregate([{ $unwind: '$items' }, { $count: 'n' }]).toArray()[0].n });

H('Q2  Filter + projection + sort + limit: five biggest Delivered orders above Rs 50,000 (no items, no _id noise)');
printjson(db.orders.find({ status: 'Delivered', total_amount: { $gt: 50000 } }, { _id: 0, customer_id: 1, order_date: 1, total_amount: 1 }).sort({ total_amount: -1 }).limit(5).toArray());

H('Q3  Count with a filter on an embedded array: orders with 3 or more units of one line of product P007');
printjson({ orders: db.orders.countDocuments({ items: { $elemMatch: { product_id: 'P007', quantity: { $gte: 3 } } } }) });

H('Q4  Filter on two values + projection that hides e-mail + sort: business customers in Delhi or Mumbai, oldest sign-ups first (top 5)');
printjson(db.customers.find({ segment: 'business', city: { $in: ['Delhi', 'Mumbai'] } }, { _id: 1, name: 1, city: 1, signup_date: 1 }).sort({ signup_date: 1 }).limit(5).toArray());

H('Q5  distinct + group: payment methods and the order count / share per order status');
printjson(db.orders.distinct('payment_method').sort());
printjson(db.orders.aggregate([{ $group: { _id: '$status', orders: { $sum: 1 } } }, { $sort: { orders: -1 } },
{ $project: { status: '$_id', _id: 0, orders: 1, share_pct: { $round: [{ $multiply: [{ $divide: ['$orders', db.orders.countDocuments()] }, 100] }, 1] } } }]).toArray());

H('Q6  RELATIONSHIP (orders -> customers via customer_id): net sales and orders by customer city');
printjson(db.orders.aggregate([{ $match: NET },
{ $lookup: { from: 'customers', localField: 'customer_id', foreignField: '_id', as: 'cust' } }, { $unwind: '$cust' },
{ $group: { _id: '$cust.city', orders: { $sum: 1 }, net_sales: { $sum: '$total_amount' } } },
{ $project: { city: '$_id', _id: 0, orders: 1, net_sales: { $round: ['$net_sales', 0] } } }, { $sort: { net_sales: -1 } }]).toArray());

H('Q7  RELATIONSHIP (embedded lines -> products via product_id): net sales by product category');
printjson(db.orders.aggregate([{ $match: NET }, { $unwind: '$items' },
{ $lookup: { from: 'products', localField: 'items.product_id', foreignField: '_id', as: 'p' } }, { $unwind: '$p' },
{ $group: { _id: '$p.category', units: { $sum: '$items.quantity' }, net_sales: { $sum: { $multiply: ['$items.quantity', '$items.unit_price', { $subtract: [1, { $divide: ['$items.discount_pct', 100] }] }] } } } },
{ $project: { category: '$_id', _id: 0, units: 1, net_sales: { $round: ['$net_sales', 0] } } }, { $sort: { net_sales: -1 } }]).toArray());

H('Q8  RELATIONSHIP (customers -> orders, reverse direction): customers who never ordered, by segment');
printjson(db.customers.aggregate([{ $lookup: { from: 'orders', localField: '_id', foreignField: 'customer_id', as: 'o' } }, { $match: { o: { $size: 0 } } },
{ $group: { _id: '$segment', customers: { $sum: 1 } } }]).toArray());

H('Q9  Top 5 customers by net sales, with name and city (join back to customers)');
printjson(db.orders.aggregate([{ $match: NET }, { $group: { _id: '$customer_id', orders: { $sum: 1 }, spend: { $sum: '$total_amount' } } }, { $sort: { spend: -1 } }, { $limit: 5 },
{ $lookup: { from: 'customers', localField: '_id', foreignField: '_id', as: 'c' } }, { $unwind: '$c' },
{ $project: { _id: 1, name: '$c.name', city: '$c.city', segment: '$c.segment', orders: 1, spend: { $round: ['$spend', 0] } } }]).toArray());

H('Q10 Dates: orders and net sales per month in 2026');
printjson(db.orders.aggregate([{ $match: { order_date: { $gte: ISODate('2026-01-01T00:00:00Z'), $lt: ISODate('2027-01-01T00:00:00Z') } } },
{ $group: { _id: { $dateToString: { format: '%Y-%m', date: '$order_date' } }, orders: { $sum: 1 }, net_sales: { $sum: { $cond: [{ $in: ['$status', ['Cancelled', 'Returned']] }, 0, '$total_amount'] } } } },
{ $project: { month: '$_id', _id: 0, orders: 1, net_sales: { $round: ['$net_sales', 0] } } }, { $sort: { month: 1 } }]).toArray());

H('Q11 Embedded array operators: average lines per order and units per order, by customer segment');
printjson(db.orders.aggregate([{ $lookup: { from: 'customers', localField: 'customer_id', foreignField: '_id', as: 'c' } }, { $unwind: '$c' },
{ $group: { _id: '$c.segment', orders: { $sum: 1 }, avg_lines: { $avg: { $size: '$items' } }, avg_units: { $avg: { $sum: '$items.quantity' } } } },
{ $project: { segment: '$_id', _id: 0, orders: 1, avg_lines: { $round: ['$avg_lines', 2] }, avg_units: { $round: ['$avg_units', 2] } } }]).toArray());

H('Q12 Products that were never sold (reference check in the other direction)');
printjson(db.products.aggregate([{ $lookup: { from: 'orders', localField: '_id', foreignField: 'items.product_id', as: 'o' } }, { $match: { o: { $size: 0 } } }, { $project: { name: 1, category: 1 } }]).toArray());

H('Q13 Index in place for Q6/Q9 (orders.customer_id)');
printjson(db.orders.getIndexes().map(i => i.name));
