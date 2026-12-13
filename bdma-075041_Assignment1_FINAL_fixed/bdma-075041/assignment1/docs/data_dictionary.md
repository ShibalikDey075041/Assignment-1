# Data dictionary (cleaned collections)

All data is **synthetic**. Currency is Indian rupees (INR, whole rupees for list prices, 2 decimals for computed amounts). All dates are UTC `Date` values. "Missing valid?" says whether a null/absent value is acceptable; if "No", a record with a missing value is wrong and was quarantined or repaired.

## `customers` - one registered shopper (300 documents)

| Field | Meaning | Type | Units / format | Allowed values | Missing valid? |
|---|---|---|---|---|---|
| `_id` | Customer key (also the reference target for `orders.customer_id`) | string | `C` + 4 digits, e.g. `C0179` | unique, pattern `^C[0-9]{4}$` | No |
| `name` | Full name (synthetic) | string | text | any non-empty | No |
| `email` | Contact e-mail (synthetic, `@example.com`) | string or null | e-mail | pattern `x@y`; unique when present | **Yes** - guest sign-ups may have none; stored as `null`, never invented |
| `city` | Home city | string | text | Delhi, Mumbai, Bengaluru, Chennai, Hyderabad, Pune, Kolkata, Gurugram | No |
| `state` | Home state | string | text | state of the city | No |
| `segment` | Customer type | string | - | `consumer`, `business` | No |
| `signup_date` | Date the account was created | date | UTC midnight | 2024-01-01 .. 2026-06-29; never after the extract date | No |

## `products` - one catalogue item (40 documents)

| Field | Meaning | Type | Units / format | Allowed values | Missing valid? |
|---|---|---|---|---|---|
| `_id` | Product key (reference target for `orders.items.product_id`) | string | `P` + 3 digits | unique, `^P[0-9]{3}$` | No |
| `name` | Product name | string | text | any non-empty | No |
| `category` | Product category | string | - | Electronics, Home & Kitchen, Fashion, Grocery, Beauty | No |
| `brand` | Brand (fictional) | string | text | any non-empty | No |
| `unit_price` | Current list price per unit | number | INR | > 0 | No |
| `stock_qty` | Units in stock at extract time | number or null | units | >= 0 | **Yes** - `null` = unknown (a negative stock count in the raw file was set to null) |
| `is_active` | Product currently sold | bool | - | true / false | No |

## `orders` - one customer order; order lines embedded (1,426 documents, 3,087 lines)

| Field | Meaning | Type | Units / format | Allowed values | Missing valid? |
|---|---|---|---|---|---|
| `_id` | Order key | string | `O` + 5 digits | unique, `^O[0-9]{5}$` | No |
| `customer_id` | **Reference** to `customers._id` | string | `C####` | must exist in `customers` | No |
| `order_date` | When the order was placed | date | UTC date-time | after the customer's `signup_date`, not after 2026-11-30 | No |
| `status` | Order state | string | - | Delivered, Shipped, Cancelled, Returned, Pending | No |
| `payment_method` | How it was paid | string | - | UPI, Card, COD, NetBanking | No |
| `shipping_city` | City the order was shipped to (may differ from home city) | string | text | the 8 cities | No |
| `items` | **Embedded** order lines | array of objects | 1-5 lines | at least 1 line | No |
| `items[].product_id` | **Reference** to `products._id` | string | `P###` | must exist in `products` | No |
| `items[].quantity` | Units on the line | number | units | >= 1 (bulk lines up to 120 are valid) | No |
| `items[].unit_price` | Price per unit **at time of sale** (a deliberate copy, see relationships) | number | INR | > 0 | No |
| `items[].discount_pct` | Discount on the line | number | percent | 0 - 90 | No (0 means no discount) |
| `total_amount` | Order value = sum of qty x unit_price x (1 - discount/100) | number | INR, 2 decimals | >= 0; must equal the lines | No |

## Reading `status` for analysis
"Net sales" in the queries excludes `Cancelled` and `Returned` orders. `Pending` and `Shipped` are kept (revenue expected).

## Raw collections
`raw_customers`, `raw_products`, `raw_orders` hold the dirty data exactly as generated (dates and some numbers as text, variant spellings, duplicates, broken references). They have no validators and an auto `_id`; the business key stays in `customer_id` / `product_id` / `order_id`. `rejected_orders` holds quarantined orders with an extra `reason` field.
