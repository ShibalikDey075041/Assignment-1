# MongoDB commands and what the outputs mean

Scripts: `scripts/02_create_collections.js` (create, validators, indexes, insert demo), `scripts/04_validation_checks.js` (checks before/after), `scripts/05_queries.js` (filters, projections, sorting, counts, relationship queries). Full output text is in `outputs/`.

> **Provenance of the output files.** All files in `outputs/` were produced by running the unmodified mongosh / mongoimport scripts against **MongoDB Atlas**. The numbers in this document and in `docs/interpretation.md` were also recomputed independently from the cleaned JSONL files and agree. The optional `tools/mongo_shim.js` (mingo-based) is kept only for offline reproduction; it is not the source of the submitted outputs.

Business interpretation of the key results is in **`docs/interpretation.md`** (finding → meaning → recommendation → limits).

## A. Creation and insertion (`02_create_collections.js`)
* `db.createCollection("customers", { validator: { $jsonSchema: ... }, validationAction: "error" })` gives each cleaned collection a schema that enforces the data dictionary (types, allowed values, ranges, required fields). The raw and quarantine collections have no validator so dirty data can be loaded and inspected.
* Indexes (and what they support):
  * `orders { customer_id: 1, order_date: -1 }` — Q6 city sales lookup + time filters
  * `orders { "items.product_id": 1 }` — Q7 category sales after `$unwind`
  * `orders { status: 1 }` — status filters and net-sales match
  * `products { category: 1 }` — category grouping
  * unique **partial** index on `customers.email` (unique only where email exists, because null is allowed)
* Insert demo on `scratch_customers` (same validator): a valid `insertOne` succeeds; a document with a lower-case city, segment `VIP` and a text date is rejected with *Document failed validation* (code 121); a repeated `_id` is rejected with *E11000 duplicate key*; `insertMany` of two valid documents succeeds. The scratch collection is then dropped.
* Loading (`mongoimport`, in `run_all.sh`): the 3 clean collections import with 0 failures *through the validators*, which is itself a validation pass (`outputs/03_mongoimport.txt`: 300 / 40 / 1,426 imported, 0 failed).

## B. Validation checks, raw vs clean (`04_validation_checks.js`)
Each check is run on both stages; the problem must show in raw and be 0 in clean. Highlights from `outputs/04_validation_checks.txt`:

| Check | Raw | Clean |
|---|---:|---:|
| duplicate customer / product / order rows | 8 / 2 / 30 | 0 / 0 / 0 |
| city / segment / category / status / payment variants | 25 / 12 / 6 / 60 / 70 | 0 |
| quantities or prices stored as text | 40 / 25 (+3 product prices) | 0 |
| order dates in DD/MM/YYYY text; future dates | 120; 10 | 0; 0 |
| quantity <= 0; discount outside 0-90 | 12; 8 | 0; 0 |
| unknown customer; unknown product in a line | 18; 14 | 0; 0 |
| total_amount != sum of lines | 55 | 0 |
| extreme quantity (>= 50) - kept, investigated | 5 | 5 |

Why "total mismatch" is 55 here but 35 in the cleaning log: the mongosh check above runs over *every* raw row, including the 12 orders with impossible quantities and 8 with impossible discounts (their stored total no longer matches the corrupted line, 35 + 12 + 8 = 55). The cleaning script judges totals only on orders that survive quarantine, so it reports 35. Both are right; they answer slightly different questions.

Also shown: distinct spellings collapse (city 21 -> 8, status 16 -> 5, payment 13 -> 4, category 10 -> 5, segment 5 -> 2); 74 quarantined orders broken down by reason; arithmetic 1,530 raw - 30 duplicates - 74 quarantined = 1,426 clean; and the five outliers each belong to a business-segment customer.

## C. Queries on the clean model (`05_queries.js`)
| # | Command idea | What the output shows |
|---|---|---|
| Q1 | `countDocuments` per collection + `$unwind` count | 300 customers, 40 products, 1,426 orders, 3,087 embedded order lines |
| Q2 | `find(filter, projection).sort().limit()` | Five biggest Delivered orders over Rs 50,000; the largest is O00046 at Rs 436,715 |
| Q3 | `$elemMatch` on the embedded array | 35 orders contain a line with >= 3 units of product P007 (matching product and quantity on the *same* line) |
| Q4 | `$in` filter, projection, sort | Earliest-signed business customers in Delhi/Mumbai, without the e-mail field |
| Q5 | `distinct`, `$group` | 4 payment methods; status mix: Delivered 70.7 %, Shipped 8.4 %, Cancelled 8.1 %, Returned 7.9 %, Pending 4.9 % |
| Q6 | `$lookup` orders -> customers | Net sales by customer city: Gurugram leads (Rs 7.43 M, 193 orders); Mumbai is lowest (Rs 3.25 M) |
| Q7 | `$unwind` + `$lookup` lines -> products | Net sales by category: Electronics Rs 25.4 M of about Rs 34.8 M in total; Grocery sells the most units (1,684) but the least money |
| Q8 | reverse `$lookup` customers -> orders | 15 customers (all consumer segment) never ordered |
| Q9 | `$group` then `$lookup` | Top five customers by net sales, all business; C0121 (Gurugram) first at Rs 1.38 M |
| Q10 | date range + `$dateToString` | Monthly orders and net sales for 2026 (Oct is the peak at Rs 4.39 M) |
| Q11 | `$size`, `$sum` over the embedded array | Both segments average 2.16 lines per order; business orders average 7.34 units vs 3.44 for consumers |
| Q12 | reverse reference check | Every product was sold at least once (empty result is the expected answer) |
| Q13 | `getIndexes()` | The supporting indexes exist |

"Net sales" excludes Cancelled and Returned orders. These results describe synthetic data (uniform generation rules), so patterns such as Gurugram leading are artefacts of the generator and say nothing about real retail.

See **`docs/interpretation.md`** for the finding / meaning / recommendation / limitations write-up of the key queries.
