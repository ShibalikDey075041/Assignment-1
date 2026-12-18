# Live MongoDB verification — Assignment 1
Observed 18 December 2026 in Atlas Data Explorer, database `retail_orders`. The database was connected and **no data or schema changes made**. The collection overview counts shown below are transcriptions, not screenshots or new import logs. The order count is exact from the Documents tab; some other counts are abbreviated by Atlas.

| Collection | Atlas displayed count | Indexes shown |
|---|---:|---:|
| customers | 300 | 2 |
| orders | 1,426 (Documents tab exact) | 4 |
| products | 40 | 2 |
| raw_customers | 308 | 1 |
| raw_orders | 1.5K (rounded UI) | 1 |
| raw_products | 42 | 1 |
| rejected_orders | 74 | 1 |

## 01 — Executed aggregate: status counts
In the `orders` collection, Aggregations → Text, entered and ran the following read-only pipeline; the UI displayed All Results, not just sample preview.

```json
[
  {"$group":{"_id":"$status","orders":{"$sum":1}}},
  {"$sort":{"orders":-1}}
]
```

| Status | Orders |
|---|---:|
| Cancelled | 115 |
| Delivered | 1,008 |
| Pending | 70 |
| Returned | 113 |
| Shipped | 120 |

All statuses agree exactly with the published JSONL export and [independent audit](audit_results.json). No screenshot was added because the screenshot capture timed out; the existing dashboard screenshot remains available in the repo.

## 02 — Reproduce and extend
Open the same database and collection in Atlas Data Explorer and repeat the pipeline. Alternatively run the supplied [read-only mongosh audit](atlas_readonly_audit.js) with an already authorized connection URI securely held locally (include the database in the URI). This new script has been syntax-checked, but not executed as a full mongosh script in this upgrade; the status aggregation above **was actually executed in the Atlas UI**.

Do not publish credentials. The original collection creation and import output files remain offline-shim outputs, not live server execution evidence. No live regeneration was attempted because the original creation script drops its target collections.
