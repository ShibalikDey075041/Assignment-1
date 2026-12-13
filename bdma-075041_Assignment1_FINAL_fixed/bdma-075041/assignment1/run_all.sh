#!/usr/bin/env bash
# Full pipeline against a REAL MongoDB.  Needs: node, mongosh, mongoimport (MongoDB Database Tools), and MONGODB_URI in .env
# The URI must name the database (.../retail_orders).  The outputs/ files are overwritten with the server's real output.
set -euo pipefail
cd "$(dirname "$0")"
if [ -f .env ]; then set -a; . ./.env; set +a; fi
: "${MONGODB_URI:?Set MONGODB_URI in .env (see .env.example)}"

node scripts/00_generate_data.js        # raw dirty data + answer key  (deterministic)
node scripts/01_clean_data.js           # clean + rejected + cleaning log
node tools/reconcile.js                 # cleaning log vs answer key

mongosh "$MONGODB_URI" --quiet --file scripts/02_create_collections.js | tee outputs/02_create_collections.txt
{
  mongoimport --uri "$MONGODB_URI" --collection raw_customers   --file data/raw/customers.jsonl
  mongoimport --uri "$MONGODB_URI" --collection raw_products    --file data/raw/products.jsonl
  mongoimport --uri "$MONGODB_URI" --collection raw_orders      --file data/raw/orders.jsonl
  mongoimport --uri "$MONGODB_URI" --collection customers       --file data/clean/customers.jsonl
  mongoimport --uri "$MONGODB_URI" --collection products        --file data/clean/products.jsonl
  mongoimport --uri "$MONGODB_URI" --collection orders          --file data/clean/orders.jsonl
  mongoimport --uri "$MONGODB_URI" --collection rejected_orders --file data/rejected/orders.jsonl
} 2>&1 | tee outputs/03_mongoimport.txt
mongosh "$MONGODB_URI" --quiet --file scripts/04_validation_checks.js | tee outputs/04_validation_checks.txt
mongosh "$MONGODB_URI" --quiet --file scripts/05_queries.js           | tee outputs/05_queries.txt
