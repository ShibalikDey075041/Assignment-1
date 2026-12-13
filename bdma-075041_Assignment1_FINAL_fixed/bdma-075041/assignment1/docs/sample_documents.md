# Sample documents

Every document below is copied from the files in `data/` by `tools/make_samples.js`. All data is **synthetic**.

## Clean documents (what the queries run on)

### `orders` - one order, order lines embedded
```json
{
  "_id": "O00001",
  "customer_id": "C0179",
  "order_date": {
    "$date": "2025-12-10T09:32:00.000Z"
  },
  "status": "Delivered",
  "payment_method": "Card",
  "items": [
    {
      "product_id": "P018",
      "quantity": 5,
      "unit_price": 2427,
      "discount_pct": 5
    },
    {
      "product_id": "P035",
      "quantity": 1,
      "unit_price": 1417,
      "discount_pct": 0
    },
    {
      "product_id": "P007",
      "quantity": 1,
      "unit_price": 42458,
      "discount_pct": 0
    }
  ],
  "shipping_city": "Gurugram",
  "total_amount": 55403.25
}
```

### `customers`
```json
{
  "_id": "C0179",
  "name": "Aarav Patel",
  "email": "aarav.patel179@example.com",
  "city": "Gurugram",
  "state": "Haryana",
  "segment": "business",
  "signup_date": {
    "$date": "2024-04-19T00:00:00.000Z"
  }
}
```

### `products` (one of the products on that order)
```json
{
  "_id": "P018",
  "name": "Slim Jeans",
  "category": "Fashion",
  "brand": "Kestrel",
  "unit_price": 2427,
  "stock_qty": 437,
  "is_active": true
}
```

## Raw (dirty) documents and what the cleaning did

### customers.city_variants  (customer_id C0296) - city spelled "Bangalore"/lower-case etc. -> canonical city
**Raw**
```json
{
  "customer_id": "C0296",
  "name": "Karan Reddy",
  "email": "karan.reddy296@example.com",
  "city": "KOLKATA",
  "state": "West Bengal",
  "segment": "consumer",
  "signup_date": "2024-11-21"
}
```
**Clean**
```json
{
  "_id": "C0296",
  "name": "Karan Reddy",
  "email": "karan.reddy296@example.com",
  "city": "Kolkata",
  "state": "West Bengal",
  "segment": "consumer",
  "signup_date": {
    "$date": "2024-11-21T00:00:00.000Z"
  }
}
```
### customers.date_format_dmy  (customer_id C0057) - signup_date as DD/MM/YYYY text -> Date
**Raw**
```json
{
  "customer_id": "C0057",
  "name": "Diya Bose",
  "email": "diya.bose57@example.com",
  "city": "Chennai",
  "state": "Tamil Nadu",
  "segment": "consumer",
  "signup_date": "11/04/2025"
}
```
**Clean**
```json
{
  "_id": "C0057",
  "name": "Diya Bose",
  "email": "diya.bose57@example.com",
  "city": "Chennai",
  "state": "Tamil Nadu",
  "segment": "consumer",
  "signup_date": {
    "$date": "2025-04-11T00:00:00.000Z"
  }
}
```
### customers.missing_email  (customer_id C0268) - email absent or "" -> null
**Raw**
```json
{
  "customer_id": "C0268",
  "name": "Arjun Bhat",
  "city": "Hyderabad",
  "state": "Telangana",
  "segment": "consumer",
  "signup_date": "2026-01-11"
}
```
**Clean**
```json
{
  "_id": "C0268",
  "name": "Arjun Bhat",
  "email": null,
  "city": "Hyderabad",
  "state": "Telangana",
  "segment": "consumer",
  "signup_date": {
    "$date": "2026-01-11T00:00:00.000Z"
  }
}
```
### products.category_variants  (product_id P014) - category typo/case -> canonical category
**Raw**
```json
{
  "product_id": "P014",
  "name": "Bedsheet Set",
  "category": "home & kitchen",
  "brand": "Cookwell",
  "unit_price": 5317,
  "stock_qty": 286,
  "is_active": true
}
```
**Clean**
```json
{
  "_id": "P014",
  "name": "Bedsheet Set",
  "category": "Home & Kitchen",
  "brand": "Cookwell",
  "unit_price": 5317,
  "stock_qty": 286,
  "is_active": true
}
```
### products.price_as_string  (product_id P025) - price as text -> number
**Raw**
```json
{
  "product_id": "P025",
  "name": "Basmati Rice 5kg",
  "category": "Grocery",
  "brand": "PureDaily",
  "unit_price": "473.00",
  "stock_qty": 77,
  "is_active": true
}
```
**Clean**
```json
{
  "_id": "P025",
  "name": "Basmati Rice 5kg",
  "category": "Grocery",
  "brand": "PureDaily",
  "unit_price": 473,
  "stock_qty": 77,
  "is_active": true
}
```
### orders.quantity_as_string  (order_id O00500) - quantity as text -> number
**Raw**
```json
{
  "order_id": "O00500",
  "customer_id": "C0217",
  "order_date": "2026-03-19T08:43:00.000Z",
  "status": "Delivered",
  "payment_method": "COD",
  "items": [
    {
      "product_id": "P033",
      "quantity": "1",
      "unit_price": 1328,
      "discount_pct": 0
    },
    {
      "product_id": "P011",
      "quantity": "2",
      "unit_price": 5302,
      "discount_pct": 20
    }
  ],
  "shipping_city": "Bengaluru",
  "total_amount": 9811.2
}
```
**Clean**
```json
{
  "_id": "O00500",
  "customer_id": "C0217",
  "order_date": {
    "$date": "2026-03-19T08:43:00.000Z"
  },
  "status": "Delivered",
  "payment_method": "COD",
  "items": [
    {
      "product_id": "P033",
      "quantity": 1,
      "unit_price": 1328,
      "discount_pct": 0
    },
    {
      "product_id": "P011",
      "quantity": 2,
      "unit_price": 5302,
      "discount_pct": 20
    }
  ],
  "shipping_city": "Bengaluru",
  "total_amount": 9811.2
}
```
### orders.date_format_dmy  (order_id O00522) - order_date as DD/MM/YYYY text -> Date
**Raw**
```json
{
  "order_id": "O00522",
  "customer_id": "C0046",
  "order_date": "20/07/2026",
  "status": "Delivered",
  "payment_method": "COD",
  "items": [
    {
      "product_id": "P023",
      "quantity": 1,
      "unit_price": 1129,
      "discount_pct": 10
    },
    {
      "product_id": "P026",
      "quantity": 1,
      "unit_price": 734,
      "discount_pct": 0
    }
  ],
  "shipping_city": "Gurugram",
  "total_amount": 1750.1
}
```
**Clean**
```json
{
  "_id": "O00522",
  "customer_id": "C0046",
  "order_date": {
    "$date": "2026-07-20T00:00:00.000Z"
  },
  "status": "Delivered",
  "payment_method": "COD",
  "items": [
    {
      "product_id": "P023",
      "quantity": 1,
      "unit_price": 1129,
      "discount_pct": 10
    },
    {
      "product_id": "P026",
      "quantity": 1,
      "unit_price": 734,
      "discount_pct": 0
    }
  ],
  "shipping_city": "Gurugram",
  "total_amount": 1750.1
}
```
### orders.status_variants  (order_id O00799) - status variant -> canonical status
**Raw**
```json
{
  "order_id": "O00799",
  "customer_id": "C0215",
  "order_date": "2024-10-12T17:28:00.000Z",
  "status": "delivered",
  "payment_method": "UPI",
  "items": [
    {
      "product_id": "P037",
      "quantity": 1,
      "unit_price": 529,
      "discount_pct": 0
    }
  ],
  "shipping_city": "Mumbai",
  "total_amount": 529
}
```
**Clean**
```json
{
  "_id": "O00799",
  "customer_id": "C0215",
  "order_date": {
    "$date": "2024-10-12T17:28:00.000Z"
  },
  "status": "Delivered",
  "payment_method": "UPI",
  "items": [
    {
      "product_id": "P037",
      "quantity": 1,
      "unit_price": 529,
      "discount_pct": 0
    }
  ],
  "shipping_city": "Mumbai",
  "total_amount": 529
}
```
### orders.total_mismatch  (order_id O00269) - total_amount does not equal the sum of lines -> recomputed
**Raw**
```json
{
  "order_id": "O00269",
  "customer_id": "C0183",
  "order_date": "2025-10-22T11:31:00.000Z",
  "status": "Shipped",
  "payment_method": "NetBanking",
  "items": [
    {
      "product_id": "P010",
      "quantity": 1,
      "unit_price": 2987,
      "discount_pct": 10
    },
    {
      "product_id": "P039",
      "quantity": 2,
      "unit_price": 706,
      "discount_pct": 0
    },
    {
      "product_id": "P005",
      "quantity": 3,
      "unit_price": 4881,
      "discount_pct": 20
    },
    {
      "product_id": "P034",
      "quantity": 5,
      "unit_price": 2156,
      "discount_pct": 0
    },
    {
      "product_id": "P029",
      "quantity": 5,
      "unit_price": 673,
      "discount_pct": 0
    }
  ],
  "shipping_city": "Delhi",
  "total_amount": 30416.7
}
```
**Clean**
```json
{
  "_id": "O00269",
  "customer_id": "C0183",
  "order_date": {
    "$date": "2025-10-22T11:31:00.000Z"
  },
  "status": "Shipped",
  "payment_method": "NetBanking",
  "items": [
    {
      "product_id": "P010",
      "quantity": 1,
      "unit_price": 2987,
      "discount_pct": 10
    },
    {
      "product_id": "P039",
      "quantity": 2,
      "unit_price": 706,
      "discount_pct": 0
    },
    {
      "product_id": "P005",
      "quantity": 3,
      "unit_price": 4881,
      "discount_pct": 20
    },
    {
      "product_id": "P034",
      "quantity": 5,
      "unit_price": 2156,
      "discount_pct": 0
    },
    {
      "product_id": "P029",
      "quantity": 5,
      "unit_price": 673,
      "discount_pct": 0
    }
  ],
  "shipping_city": "Delhi",
  "total_amount": 29959.7
}
```
### orders.unknown_customer  (order O00479) - quarantined, not loaded into `orders`
**Raw**
```json
{
  "order_id": "O00479",
  "customer_id": "C9952",
  "order_date": "2026-03-19T17:05:00.000Z",
  "status": "Delivered",
  "payment_method": "UPI",
  "items": [
    {
      "product_id": "P028",
      "quantity": 1,
      "unit_price": 811,
      "discount_pct": 10
    }
  ],
  "shipping_city": "Gurugram",
  "total_amount": 729.9
}
```
**In `rejected_orders`** (reason added)
```json
{
  "reason": "unknown_customer",
  "order_id": "O00479",
  "customer_id": "C9952",
  "order_date": "2026-03-19T17:05:00.000Z",
  "status": "Delivered",
  "payment_method": "UPI",
  "items": [
    {
      "product_id": "P028",
      "quantity": 1,
      "unit_price": 811,
      "discount_pct": 10
    }
  ],
  "shipping_city": "Gurugram",
  "total_amount": 729.9
}
```
### orders.quantity_not_positive  (order O00912) - quarantined, not loaded into `orders`
**Raw**
```json
{
  "order_id": "O00912",
  "customer_id": "C0096",
  "order_date": "2026-06-11T14:58:00.000Z",
  "status": "Delivered",
  "payment_method": "NetBanking",
  "items": [
    {
      "product_id": "P021",
      "quantity": 5,
      "unit_price": 3688,
      "discount_pct": 15
    },
    {
      "product_id": "P013",
      "quantity": -2,
      "unit_price": 2522,
      "discount_pct": 0
    },
    {
      "product_id": "P030",
      "quantity": 2,
      "unit_price": 92,
      "discount_pct": 5
    }
  ],
  "shipping_city": "Gurugram",
  "total_amount": 20892.8
}
```
**In `rejected_orders`** (reason added)
```json
{
  "reason": "quantity_not_positive",
  "order_id": "O00912",
  "customer_id": "C0096",
  "order_date": "2026-06-11T14:58:00.000Z",
  "status": "Delivered",
  "payment_method": "NetBanking",
  "items": [
    {
      "product_id": "P021",
      "quantity": 5,
      "unit_price": 3688,
      "discount_pct": 15
    },
    {
      "product_id": "P013",
      "quantity": -2,
      "unit_price": 2522,
      "discount_pct": 0
    },
    {
      "product_id": "P030",
      "quantity": 2,
      "unit_price": 92,
      "discount_pct": 5
    }
  ],
  "shipping_city": "Gurugram",
  "total_amount": 20892.8
}
```
### orders.future_date  (order O01227) - quarantined, not loaded into `orders`
**Raw**
```json
{
  "order_id": "O01227",
  "customer_id": "C0174",
  "order_date": "2027-09-14T09:20:00.000Z",
  "status": "Delivered",
  "payment_method": "COD",
  "items": [
    {
      "product_id": "P029",
      "quantity": 1,
      "unit_price": 673,
      "discount_pct": 0
    },
    {
      "product_id": "P034",
      "quantity": 1,
      "unit_price": 2156,
      "discount_pct": 0
    },
    {
      "product_id": "P013",
      "quantity": 2,
      "unit_price": 2522,
      "discount_pct": 0
    }
  ],
  "shipping_city": "Kolkata",
  "total_amount": 7873
}
```
**In `rejected_orders`** (reason added)
```json
{
  "reason": "future_date",
  "order_id": "O01227",
  "customer_id": "C0174",
  "order_date": "2027-09-14T09:20:00.000Z",
  "status": "Delivered",
  "payment_method": "COD",
  "items": [
    {
      "product_id": "P029",
      "quantity": 1,
      "unit_price": 673,
      "discount_pct": 0
    },
    {
      "product_id": "P034",
      "quantity": 1,
      "unit_price": 2156,
      "discount_pct": 0
    },
    {
      "product_id": "P013",
      "quantity": 2,
      "unit_price": 2522,
      "discount_pct": 0
    }
  ],
  "shipping_city": "Kolkata",
  "total_amount": 7873
}
```
