# Interpretation of query results (Assignment 1)

Each block follows the required pattern: **Finding → Business meaning → Supported recommendation → Limitations**.  
All numbers come from the cleaned collections (1,426 orders, 300 customers, 40 products). Data is synthetic with uniform generation rules, so patterns are method demonstrations, not evidence about real retail.

**Volume-floor rule used here:** rates and rankings are only interpreted when the denominator is large enough to be stable (city-level ≥ 100 orders; customer-level rankings use absolute net sales, not rates on tiny bases).

---

### Q1 — Collection and line counts
- **Finding:** 300 customers, 40 products, 1,426 clean orders, 3,087 embedded order lines.
- **Business meaning:** The model is small but complete enough to exercise filters, joins and embedded-array queries.
- **Supported recommendation:** Use these counts as the reconciliation baseline before any analysis query.
- **Limitations:** Synthetic scale; real catalogues and order books are larger and messier.

---

### Q2 — Largest delivered orders
- **Finding:** Five delivered orders exceed ₹50,000; the largest is O00046 at ₹436,715 (bulk business grocery lines).
- **Business meaning:** A small number of bulk business orders dominate the top of the value distribution.
- **Supported recommendation:** Tag bulk business orders separately in reporting so average order value is not skewed when monitoring consumer behaviour.
- **Limitations:** The five bulk outliers were deliberately generated and kept; their size is by design, not an organic discovery.

---

### Q5 — Status mix
- **Finding:** Delivered 70.7 %, Shipped 8.4 %, Cancelled 8.1 %, Returned 7.9 %, Pending 4.9 % (n = 1,426).
- **Business meaning:** Most orders complete; cancellation and return rates are material (~16 % combined).
- **Supported recommendation:** Track cancellation and return rates as separate operational KPIs; do not fold them into a single “non-delivered” bucket.
- **Limitations:** No reason codes for cancels/returns in this dataset, so the rates cannot be diagnosed further here.

---

### Q6 — Net sales by customer city (relationship query)
- **Finding:** Gurugram leads net sales at ₹7.43 M from 193 orders; Mumbai is lowest at ₹3.25 M (net sales = orders whose status is not Cancelled or Returned).
- **Business meaning:** Sales are concentrated in a few cities; Gurugram’s lead is driven by high-value business customers (see Q9).
- **Supported recommendation:** Prioritise retention contact for the top business customers in Gurugram before expanding acquisition spend in lower-yield cities.
- **Limitations:** City ranking is an artefact of the generator (business customers were over-sampled in some cities). This is not evidence of real demand by city. Denominators are adequate (≥ 100 orders per city in the top ranks).

---

### Q7 — Net sales by category (relationship query)
- **Finding:** Electronics contributes ₹25.4 M of ~₹34.8 M total net sales; Grocery sells the most units (1,684) but the least money.
- **Business meaning:** Revenue is electronics-heavy; unit volume and revenue rank differently.
- **Supported recommendation:** Report both revenue and unit volume by category; a volume-only view would overstate Grocery’s commercial importance.
- **Limitations:** Category mix and price ranges were fixed in generation; the dominance of Electronics is designed, not discovered.

---

### Q8 — Customers with no orders
- **Finding:** 15 customers (all consumer segment) never placed an order.
- **Business meaning:** A small inactive cohort exists even in this short window.
- **Supported recommendation:** Exclude never-ordered customers from “active customer” denominators when calculating conversion or repeat rates.
- **Limitations:** Sign-up window is long relative to the order window; some “inactive” customers may simply be recent sign-ups. No marketing-touch data exists to test activation levers.

---

### Q9 — Top customers by net sales
- **Finding:** Top five customers by net sales are all business segment; C0121 (Gurugram) leads at ₹1.38 M.
- **Business meaning:** A handful of business accounts drive a large share of revenue.
- **Supported recommendation:** Maintain a named account list for the top business customers and review their order cadence monthly.
- **Limitations:** Rankings use absolute net sales (stable), not rates on small bases. Synthetic concentration may be stronger than in real retail.

---

### Q11 — Basket size by segment
- **Finding:** Both segments average 2.16 lines per order; business orders average 7.34 units vs 3.44 for consumers.
- **Business meaning:** Business customers buy more units per order, not more distinct lines.
- **Supported recommendation:** Design bulk-friendly shipping and invoicing for the business segment; consumer offers can stay line-focused.
- **Limitations:** Quantity rules differed by segment in the generator; the unit gap is partly by design.

---

### Cross-query decision (what the cleaned data can support)
If one operational priority had to be chosen from this dataset alone: **protect and grow the business-segment accounts in Gurugram and the Electronics category**, because they dominate net sales, while reporting consumer metrics on a volume-adjusted basis so bulk orders do not distort them.

**What this data cannot establish:** causal effects of any promotion, price change or service change; real geographic demand; true cancellation reasons; profitability (no cost or margin fields).
