ASSIGNMENT = 1
SOURCE_DIRECTORY = "bdma-075041_Assignment1_FINAL_fixed/bdma-075041/assignment1"
"""Independent, read-only reconciliation of the published synthetic JSONL files."""
import argparse
import collections
import datetime
import hashlib
import json
import math
import pathlib
import statistics
import sys

P = pathlib.Path
p = argparse.ArgumentParser(description=__doc__)
p.add_argument('--source', type=P, default=P(__file__).resolve().parent / SOURCE_DIRECTORY)
a = p.parse_args()
root = a.source
food = ASSIGNMENT == 2
entities = ['customers','restaurants','riders','orders'] if food else ['customers','products','orders']
keys = {'customers':'customer_id','products':'product_id','orders':'order_id','riders':'rider_id','restaurants':'restaurant_id'}
hashes, data, checks, flow = {}, {}, [], {}
def check(name, violations):
    checks.append({'test':name,'violations':int(violations),'pass':not violations})
def read(path):
    b = path.read_bytes()
    hashes[str(path.relative_to(root))] = hashlib.sha256(b).hexdigest()
    return [json.loads(l) for l in b.decode('utf-8').splitlines() if l.strip()]
def dt(x):
    return datetime.datetime.fromisoformat(x['$date'].replace('Z','+00:00'))
def numeric(x):
    return type(x) in (int,float) and math.isfinite(x)
def isdate(x):
    try: return dt(x).tzinfo is not None
    except (KeyError,TypeError,ValueError): return False
def counts(xs): return dict(sorted(collections.Counter(xs).items()))
def rate(k,n): return round(100*k/n,2) if n else None
def wilson(k,n):
    if not n:return None
    z=1.96; q=k/n; d=1+z*z/n; c=(q+z*z/(2*n))/d
    h=z*math.sqrt(q*(1-q)/n+z*z/(4*n*n))/d
    return [round(100*(c-h),2),round(100*(c+h),2)]
def band(k,n): return {'n':n,'events':k,'rate_pct':rate(k,n),'wilson_95_pct':wilson(k,n)}
for name in entities:
    key=keys[name]
    raw,clean,rejected=[read(root/'data'/s/(name+'.jsonl')) for s in ['raw','clean','rejected']]
    data[name]=clean
    raw_ids={r[key] for r in raw}
    first={}; mismatches=0
    for r in raw:
        k=r[key]
        if k in first and r!=first[k]:mismatches+=1
        first.setdefault(k,r)
    cids={r['_id'] for r in clean}; qids={r[key] for r in rejected}
    check(name+': clean IDs unique',len(clean)-len(cids))
    check(name+': quarantine IDs unique',len(rejected)-len(qids))
    check(name+': duplicate copies identical',mismatches)
    check(name+': clean and quarantine disjoint',len(cids&qids))
    check(name+': raw unique IDs accounted for',len(raw_ids^(cids|qids)))
    check(name+': reasons on quarantine',sum(not r.get('reason') for r in rejected))
    flow[name]={'raw':len(raw),'duplicates':len(raw)-len(raw_ids),'quarantined':len(rejected),'clean':len(clean),'retention_pct':rate(len(clean),len(raw)),'rejection_reasons':counts(r['reason'] for r in rejected)}
    check(name+': rows reconcile',abs(len(raw)-(len(raw)-len(raw_ids))-len(rejected)-len(clean)))
    data[name]=clean
log=json.loads((root/'outputs/cleaning_log.json').read_text())
for n,m in flow.items():
    check(n+': agrees with original log',sum(m[k]!=log['flow'][n][lk] for k,lk in [('raw','raw'),('clean','clean'),('quarantined','rejected')]))
ids={k:{r['_id'] for r in v} for k,v in data.items()}
o=data['orders']
check('orders: customer references',sum(r['customer_id'] not in ids['customers'] for r in o))
check('customers: typed signup dates',sum(not isdate(r['signup_date']) for r in data['customers']))
status=counts(r['status'] for r in o)
metrics={'order_status_counts':status,'clean_order_count':len(o)}
if food:
    check('orders: restaurant references',sum(r['restaurant_id'] not in ids['restaurants'] for r in o))
    check('orders: optional rider references',sum(r.get('rider_id') is not None and r['rider_id'] not in ids['riders'] for r in o))
    check('orders: placed dates',sum(not isdate(r['placed_at']) for r in o))
    check('orders: valid statuses',sum(r['status'] not in ['Delivered','Cancelled_Customer','Cancelled_Restaurant','Failed'] for r in o))
    check('orders: positive quantities and prices',sum(not r['items'] or any(type(i['qty']) is not int or i['qty']<=0 or not numeric(i['price']) or i['price']<=0 for i in r['items']) for r in o))
    check('orders: item subtotal',sum(abs(sum(i['qty']*i['price'] for i in r['items'])-r['pricing']['subtotal'])>0.01 for r in o))
    check('orders: total reconciles',sum(abs(r['pricing']['subtotal']-r['pricing']['discount']+r['pricing']['delivery_fee']-r['pricing']['total'])>0.01 for r in o))
    check('orders: discount percent/rate',sum(not 0<=r['pricing']['discount_pct']<=100 or abs(r['pricing']['discount']-r['pricing']['subtotal']*r['pricing']['discount_pct']/100)>1.01 for r in o))
    d=[r for r in o if r['status']=='Delivered']
    check('delivered: rider and actual delivery date',sum(r.get('rider_id') not in ids['riders'] or not isdate(r['timeline']['delivered_at']) for r in d))
    def minutes(r): return (dt(r['timeline']['delivered_at'])-dt(r['placed_at'])).total_seconds()/60
    check('delivered: nonnegative elapsed minutes',sum(minutes(r)<0 for r in d))
    cancel=[r for r in o if r['status'].startswith('Cancelled_')]
    peak=[r for r in d if dt(r['placed_at']).hour in {12,13,19,20,21}]; off=[r for r in d if r not in peak]
    def sla(rs,t=45):return band(sum(minutes(r)>t for r in rs),len(rs))
    zones=sorted({r['zone'] for r in o})
    metrics.update({'delivered_sla_over_45_min':sla(d),'threshold_sensitivity':{str(t):sla(d,t) for t in [40,45,50,60]},'peak_sla':sla(peak),'offpeak_sla':sla(off),'median_delivery_minutes':statistics.median(minutes(r) for r in d),'cancellation':band(len(cancel),len(o)),'cancelled_order_value_inr':round(sum(r['pricing']['total'] for r in cancel),2),'zone_sla':{z:sla([r for r in d if r['zone']==z]) for z in zones},'zone_cancellation':{z:band(sum(r['zone']==z for r in cancel),sum(r['zone']==z for r in o)) for z in zones},'cancellation_reasons':counts(str(r.get('cancel_reason')) for r in cancel)})
else:
    check('orders: order date type',sum(not isdate(r['order_date']) for r in o))
    check('orders: accepted status',sum(r['status'] not in ['Delivered','Shipped','Cancelled','Returned','Pending'] for r in o))
    check('products: positive price',sum(not numeric(r['unit_price']) or r['unit_price']<=0 for r in data['products']))
    check('products: known stock nonnegative',sum(r.get('stock_qty') is not None and (not numeric(r['stock_qty']) or r['stock_qty']<0) for r in data['products']))
    check('orders: product references',sum(i['product_id'] not in ids['products'] for r in o for i in r['items']))
    check('orders: line item validity',sum(not r['items'] or any(type(i['quantity']) is not int or i['quantity']<=0 or not numeric(i['unit_price']) or i['unit_price']<=0 or not 0<=i['discount_pct']<=100 for i in r['items']) for r in o))
    def line(i):return i['quantity']*i['unit_price']*(1-i['discount_pct']/100)
    check('orders: total from line items',sum(abs(sum(line(i) for i in r['items'])-r['total_amount'])>0.011 for r in o))
    net=[r for r in o if r['status'] not in ('Returned','Cancelled')]
    delivered=[r for r in o if r['status']=='Delivered']
    category={r['_id']:r['category'] for r in data['products']}
    cats=collections.defaultdict(float);cities=collections.defaultdict(float)
    for r in net:
        cities[r['shipping_city']]+=r['total_amount']
        for i in r['items']:cats[category[i['product_id']]]+=line(i)
    def rank(d):return {k:round(v,2) for k,v in sorted(d.items(),key=lambda kv:-kv[1])}
    metrics.update({'embedded_order_lines':sum(len(r['items']) for r in o),'delivered_rate':band(len(delivered),len(o)),'delivered_value_inr':round(sum(r['total_amount'] for r in delivered),2),'non_cancelled_non_returned_order_value_inr':round(sum(r['total_amount'] for r in net),2),'all_order_value_inr':round(sum(r['total_amount'] for r in o),2),'median_order_value_inr':statistics.median(r['total_amount'] for r in o),'net_order_value_by_category_inr':rank(cats),'net_order_value_by_city_inr':rank(cities)})
report={'assignment':ASSIGNMENT,'scope':'Independent offline audit of repository JSONL only; synthetic data; not a MongoDB execution log.','flow':flow,'original_cleaning_checks':len(log['checks']),'tests':checks,'passed':sum(c['pass'] for c in checks),'failed':sum(not c['pass'] for c in checks),'metrics':metrics,'sha256':hashes}
print(json.dumps(report,indent=2))
sys.exit(1 if report['failed'] else 0)
