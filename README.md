# BDMA Assignment 1 — Retail Orders — MongoDB Data Preparation and Analytics

**Shibalik Dey | 075041 | PGDM (Business Data Analytics), FORE School of Management**

Design and validate a retail order database; demonstrate raw-to-clean preparation, document modeling, relationship-aware queries and managerial insights.

## Executive results

- **1,426** clean orders, **300** customers and **40** products; 3,087 embedded order lines.
- **70.69% delivered** (1,008/1,426); 115 cancelled and 113 returned.
- ₹3.48 crore non-cancelled/non-returned order value; ₹2.89 crore delivered-only value.
- **33/33 independent audit checks passed**. The original cleaning log tracks 29 checks/actions.

## Explore the project

| Deliverable | Link |
|---|---|
| Live MongoDB Atlas Charts dashboard | [Open dashboard](https://charts.mongodb.com/charts-project-0-gsnampc/dashboards/b53d2cdb-b53e-4e2f-9e0a-97a34794fd88) |
| Interactive offline dashboard | [HTML dashboard](Assignment1_Dashboard.html) (download and open locally) |
| Print-ready one-page brief | [One-page report](Assignment1_One_Page_Report.pdf) |
| Atlas dashboard evidence | [Existing dashboard image](Atlas_Dashboard.jpg) |
| Dashboard aggregation pipelines | [dashboard_pipelines.js](dashboard_pipelines.js) |
| Technical and analytical report (new) | [Technical_Report.md](Technical_Report.md) |
| Independent dataset audit (new) | [audit_dataset.py](audit_dataset.py) · [audit_results.json](audit_results.json) |
| Live server verification (new) | [Atlas_Verification.md](Atlas_Verification.md) · [read-only mongosh audit](atlas_readonly_audit.js) |
| Original complete source | [Project README](bdma-075041_Assignment1_FINAL_fixed/bdma-075041/assignment1/README.md) · [raw data](bdma-075041_Assignment1_FINAL_fixed/bdma-075041/assignment1/data/raw/) · [clean data](bdma-075041_Assignment1_FINAL_fixed/bdma-075041/assignment1/data/clean/) · [quarantine](bdma-075041_Assignment1_FINAL_fixed/bdma-075041/assignment1/data/rejected/) |
| Model and data dictionary | [Model](bdma-075041_Assignment1_FINAL_fixed/bdma-075041/assignment1/docs/relationships.md) · [Fields](bdma-075041_Assignment1_FINAL_fixed/bdma-075041/assignment1/docs/data_dictionary.md) |
| Cleaning and analysis | [Cleaning log](bdma-075041_Assignment1_FINAL_fixed/bdma-075041/assignment1/docs/cleaning_log.md) · [Business interpretation](bdma-075041_Assignment1_FINAL_fixed/bdma-075041/assignment1/docs/interpretation.md) · [Logged outputs](bdma-075041_Assignment1_FINAL_fixed/bdma-075041/assignment1/outputs/) |

## Raw → clean reconciliation

| Collection | Raw | Duplicates removed | Quarantined | Clean |
|---|---:|---:|---:|---:|
| customers | 308 | 8 | 0 | 300 |
| products | 42 | 2 | 0 | 40 |
| orders | 1,530 | 30 | 74 | 1,426 |

All data are **synthetic**, deliberately generated with controlled issues; no real customer or merchant data is present.

## Reproduce the new audit (read-only, no MongoDB credentials needed)

```bash
python3 audit_dataset.py
# optional: save a fresh report
python3 audit_dataset.py > audit_results.json
```

The standard-library audit tests file lineage, ID integrity, references, data types and order totals; computes business metrics and records SHA-256 file digests. Exact sources, findings and check-by-check results are in the report and JSON. The live Atlas status aggregation was executed on 18 December 2026: all status counts matched the offline dataset. The live dashboard may rank entities by ID because of its lookup-source limitation. The original relationship-aware queries map IDs to names.

## Full project reproduction and safety

Original generator, cleaning, validation and query scripts are in the project directory (Node.js 18+, mongosh and MongoDB Database Tools for full original workflow). **Do not run the original setup or run_all.sh on a shared/existing database:** its creation script drops target collections. Use a disposable database only if a rebuild is required. For existing Atlas data use [atlas_readonly_audit.js](atlas_readonly_audit.js), which aborts if the database name differs; it performs no writes. Never publish connection strings. The creation/import output files under the original project are offline-shim outputs; historical validation/business query outputs are documented as real mongosh executions. The new full mongosh audit is syntax-checked, not newly run in shell; the status aggregation was run in the live UI.

## Limitations and AI-use disclosure

This is an academic demonstration with reproducible simulation, not evidence about an actual business or real individuals. No causal or profit claims. Original project disclosure remains in the nested README. ChatGPT assisted in the new audit, analytical reporting, additional query verification and repository documentation. Student review of the upgraded material is recommended before assessment.
