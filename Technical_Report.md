# Assignment 1 | Technical and analytical report
**Shibalik Dey · 075041 · PGDM BDA, FORE School of Management**  
**Retail Orders — MongoDB Data Preparation and Analytics**  
Version: 18 December 2026 upgrade. All records are synthetic.

## 1. Executive summary

- **1,426** clean orders, **300** customers and **40** products; 3,087 embedded order lines.
- **70.69% delivered** (1,008/1,426); 115 cancelled and 113 returned.
- ₹3.48 crore non-cancelled/non-returned order value; ₹2.89 crore delivered-only value.
- **33/33 independent audit checks passed**. The original cleaning log tracks 29 checks/actions.

## 2. Data lineage and model

```mermaid
flowchart LR
 Raw["Seeded raw JSONL"] --> D["Deduplicate by business ID"]
 D --> V["Normalize and validate"]
 V -->|Valid or repairable| C["Clean JSONL / MongoDB collections"]
 V -->|Unrecoverable| Q["Quarantine with reason"]
 C --> A["Relationship-aware aggregation / dashboard"]
 C --> R["Independent read-only audit"]
 Q --> R
 Raw --> R
```

| Collection | Raw | Duplicates removed | Quarantined | Clean |
|---|---:|---:|---:|---:|
| customers | 308 | 8 | 0 | 300 |
| products | 42 | 2 | 0 | 40 |
| orders | 1,530 | 30 | 74 | 1,426 |

Orders embed individual order lines (quantity, price and discount at purchase time). The customer and product master collections are referenced by IDs, avoiding duplication of attributes that may change over time.

The fixed generator, cleaning log and original reconciliation script remain in the [source directory](bdma-075041_Assignment1_FINAL_fixed/bdma-075041/assignment1/README.md). The [relationship diagram](bdma-075041_Assignment1_FINAL_fixed/bdma-075041/assignment1/docs/relationships.md) and [field dictionary](bdma-075041_Assignment1_FINAL_fixed/bdma-075041/assignment1/docs/data_dictionary.md) document the data model.

## 3. Data quality controls and independent reconciliation

| Quarantine reason | Documents |
|---|---:|
| `discount_out_of_range` | 8 |
| `future_date` | 10 |
| `missing_customer_id` | 6 |
| `missing_order_date` | 6 |
| `quantity_not_positive` | 12 |
| `unknown_customer` | 18 |
| `unknown_product` | 14 |

- JSONL SHA-256 hashes in [audit_results.json](audit_results.json) allow identification of exact source files.
- The audit independently re-reads every raw, clean and quarantine file; tests business ID uniqueness, identical copies, set equality and disjointness, quarantined reasons, row accounting, foreign keys, dates, positive quantities, and arithmetic reconciliation.
- 33 of 33 independently executed tests passed; the original generator log has 29 tracked checks/actions. These are different measures, not additive claims of unique checks.
- Original [cleaning log](bdma-075041_Assignment1_FINAL_fixed/bdma-075041/assignment1/docs/cleaning_log.md) explains what was normalized, repaired, retained and quarantined; optional nulls were retained rather than inventing facts. Unrecoverable records were segregated.
- Clean order retention 93.20% of raw rows (includes the duplicate removals). Results exclude quarantined orders.

## 4. Analysis and decision-making

### Business interpretation — separate fulfillment from order value

70.69% delivered (1,008/1,426); 115 cancelled (8.06%) and 113 returned (7.92%). Track these separately rather than treating every open or failed order as lost sales. The 70 pending and 120 shipped orders are still non-final. All-order value = ₹40,761,338.20; value excluding Cancelled and Returned = ₹34,762,286.65; delivered-only value = ₹28,948,787.65. The latter is a fulfillment proxy, not accounting revenue. Median order value = ₹10,493.15; retain bulk orders, and segment rather than remove valid large purchases.

| Category | Order value excluding Cancelled/Returned |
|---|---:|
| Electronics | ₹25,440,764.20 |
| Home & Kitchen | ₹3,934,734.90 |
| Fashion | ₹2,628,458.85 |
| Beauty | ₹1,913,954.65 |
| Grocery | ₹844,374.05 |

Electronics contributes **73.18%** of the retained order value. Reconcile category totals to order totals; this is not margin data. Grocery sells high unit volume but much lower value, so use both order value and units when reviewing mix.

| Shipping city | Order value excluding Cancelled/Returned |
|---|---:|
| Gurugram | ₹7,133,852.55 |
| Chennai | ₹4,834,990.60 |
| Mumbai | ₹4,181,118.85 |
| Hyderabad | ₹3,843,474.50 |
| Delhi | ₹3,842,968.05 |
| Pune | ₹3,777,851.80 |
| Kolkata | ₹3,603,262.50 |
| Bengaluru | ₹3,544,767.80 |

**Dimension clarity:** this table is grouped by `orders.shipping_city`; the original Q6 joins `customers.city` and therefore has different sums. Both are valid but not interchangeable. Live Charts rankings may display IDs as a result of source/lookup limitations; the original relationship-aware query output maps them to entity names.

| Proposed action | Owner | Metric | Guardrail |
|---|---|---|---|
| Segment bulk/business orders | Sales operations | Median value and units by segment | Keep valid outliers; report the segment separately |
| Monitor returns and cancellations | Fulfillment | Separate counts and rates | No reason field or causal claim |
| Track category concentration | Merchandising | Order value and unit mix | Do not infer profit |
| Review inactive customers | CRM | Customer order activity by tenure | No contact campaign without eligibility or consent |

The simulated generator deliberately creates data errors and value concentration. These are practice results, not facts about retail demand in real markets.

## 5. Reproducibility and verification

Clone the repository and run `python3 audit_dataset.py` (Python 3, standard library only). To write the JSON report use `python3 audit_dataset.py > audit_results.json`. To use a local export in a different directory pass `--source /path/to/original/project`. Exit status 1 indicates a failed check; review the report before using its metrics.

The live Data Explorer status aggregation was executed 18 December 2026 with matching counts. See [Atlas verification](Atlas_Verification.md) for exact status counts, collection overview observations and evidence limits. The mongo script is new and read-only; only the UI status query was run by this upgrade. Original real mongosh query and validation outputs are available in [bdma-075041_Assignment1_FINAL_fixed/bdma-075041/assignment1/outputs](bdma-075041_Assignment1_FINAL_fixed/bdma-075041/assignment1/outputs/); original collection-creation and import text files were generated offline. Never execute the original `run_all.sh` on a live/shared database: the setup script drops target collections.

## 6. Limits and disclosure

Data are fixed-seed synthetic examples, not representative observations. Results are descriptive; neither real-world causal conclusions nor profit estimates follow. Original datasets, source scripts, historical outputs, dashboards and printed briefs remain intact. AI-assisted enhancement: ChatGPT helped implement the independent audit, reproduce aggregate statistics, execute and transcribe the read-only Atlas status check, and assemble documentation. The student should review and be able to explain all findings before submission; no new claim of student-only authorship is made.
