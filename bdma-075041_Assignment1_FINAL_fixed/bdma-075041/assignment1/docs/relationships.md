# Domain, data creation and relationships

## Domain and what one document represents
An online retailer in India selling five product categories. 
* `customers` - one document = one registered shopper.
* `products` - one document = one catalogue item.
* `orders` - one document = one customer order, **with its order lines embedded** in the `items` array.

## How the data was created (SYNTHETIC)
Nothing is taken from a real retailer or real people. `scripts/00_generate_data.js` builds it with a fixed seed (`20261207`), so every run produces byte-identical files. 

Generation rules
* 300 customers: names from two fixed lists, e-mails on the reserved `example.com` domain, 8 cities, 80 % consumer / 20 % business, sign-up date uniform over 2024-01-01 .. 2026-06-29.
* 40 products: 8 in each of 5 categories, price drawn uniformly from a category range (Electronics 999-45,000; Home & Kitchen 299-6,000; Fashion 349-4,500; Grocery 49-900; Beauty 99-2,500), 92 % active.
* 1,500 orders: business customers are chosen more often (42 % of orders); order date uniform between sign-up and 2026-11-30; status 70/10/8/7/5 % (Delivered/Shipped/Cancelled/Returned/Pending); payment UPI 45 / Card 30 / COD 15 / NetBanking 10 %; 1-5 distinct products per order; quantity usually 1-4 (business up to 10); discount drawn from {0,0,0,5,10,15,20} %; shipping city equals home city 85 % of the time.
* 5 orders are deliberately **bulk business orders** (80-120 units of a grocery line). They are legitimate extreme values that the cleaning must keep.
* Then defects are injected (documented, exact counts, never two defects on one record): duplicates, missing values, number/date-as-text, DD/MM/YYYY dates, spelling/case/typo variants, impossible quantities and discounts, future dates, broken customer and product references, and wrong totals. The generator writes `data/raw/generation_manifest.json` - an answer key listing every injected defect. `tools/reconcile.js` compares that key with the cleaning log (all counts match).

## Entities, identifiers and links

```mermaid
erDiagram
    CUSTOMERS ||--o{ ORDERS : "places (orders.customer_id -> customers._id)"
    ORDERS ||--|{ ORDER_LINES : "embeds items[]"
    PRODUCTS ||--o{ ORDER_LINES : "sold as (items.product_id -> products._id)"
    CUSTOMERS { string _id PK "C0001" }
    PRODUCTS { string _id PK "P001" }
    ORDERS { string _id PK "O00001" }
    ORDER_LINES { string product_id FK "quantity, unit_price, discount_pct" }
```

| Link | Cardinality | Stored as | Key |
|---|---|---|---|
| customer -> orders | one-to-many (0..n) | **reference**: `orders.customer_id` | `customers._id` |
| order -> order lines | one-to-many (1..5) | **embedded** array `orders.items` | none (lines have no identity of their own) |
| order line -> product | many-to-one | **reference**: `orders.items.product_id` | `products._id` |

Sample documents for each collection are in `docs/sample_documents.md`.

## What is embedded, what is referenced, and why
| Decision | Why |
|---|---|
| **Order lines embedded in the order** | A line has no meaning outside its order and is always read with it; there are at most 5 per order, so the document stays small and can never grow without bound; the order and its total are written atomically; most order queries need no join. |
| **Customer referenced, not embedded** | A customer places many orders (the busiest customer has 20 in this data) and their details change (city, e-mail). Embedding would copy the customer into every order and let copies drift apart. One customer document is updated in one place. |
| **Product referenced from the line** | Products are shared by thousands of lines and change independently (stock, active flag, list price). |
| **Deliberate copies (denormalised): `items.unit_price`, `items.discount_pct`, `shipping_city`** | These are facts *at the time of sale*. If the catalogue price changes tomorrow, last year's invoices must not change. A customer may ship to another city than home. They are not duplicates of master data. |
| **`total_amount` stored although derivable** | Convenient for filters and sorting; the cleaning and validation steps prove it equals the sum of the lines, so the copy cannot silently disagree. |

Trade-off accepted: questions that need customer or product attributes (sales by customer city, sales by category) need a `$lookup` (queries Q6, Q7, Q9). The indexes created in `02_create_collections.js` (`orders.customer_id`, `orders.items.product_id`) support those joins. This is my own model for retail; it is not the course example schema.

## Date convention
Slash dates are read as **DD/MM/YYYY** (Indian convention). Evidence: among the raw slash dates, 76 of the 120 slash-format order dates have a first number above 12, which cannot be a month.
