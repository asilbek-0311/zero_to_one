"""Merge OpenStreetMap and Overture restaurants inside Tashkent city districts."""
import json, re, collections
from common import *
R = "data/raw/"
DN = {1751444:"Yashnobod",2434059:"Uchtepa",2439529:"Shayxontohur",2441651:"Olmazor",2441810:"Chilonzor",2443769:"Yakkasaroy",2447546:"Sergeli",2447560:"Bektemir",2447634:"Mirobod",2448072:"Yunusobod",5620904:"Mirzo Ulug‘bek",12030887:"Yangihayot"}
segs = {}
for x in json.load(open(R+"osm_tashkent_districts.json"))["elements"]:
    if x["id"] in DN:
        segs[DN[x["id"]]] = [((a["lat"],a["lon"]),(b["lat"],b["lon"])) for m in x["members"] if m["type"]=="way" and m.get("role")!="inner" and m.get("geometry") for a,b in zip(m["geometry"],m["geometry"][1:])]
def district(lat, lon): return next((n for n,s in segs.items() if inside(lat,lon,s)), None)

recs, skipped = [], collections.Counter()
def new(**k):
    r = dict(name=None,names={},phones=[],bad_phones=[],website=[],instagram=[],telegram=[],facebook=[],email=[],address=None,cuisine=[],hours=None,extra={},src=[],osm_edit=None,conf=None); r.update(k); return r
def add_link(r, u):
    k, v = link(u)
    if k and v not in r[k]: r[k].append(v)

for x in json.load(open(R+"osm_tashkent_restaurants.json"))["elements"]:
    t = x["tags"]; p = x.get("center", x)
    if not t.get("name"): skipped["osm: no name"] += 1; continue
    r = new(name=t["name"].strip(), pos=(p["lat"],p["lon"]), src=[f"osm:{x['type']}/{x['id']}"], osm_edit=max(x["timestamp"][:10], t.get("check_date","")[:10]))
    r["names"] = {l:t["name:"+l] for l in ("uz","ru","en") if t.get("name:"+l)}
    for k in ("phone","contact:phone","contact:mobile"):
        o,b = phones(t.get(k)); r["phones"] += [q for q in o if q not in r["phones"]]; r["bad_phones"] += b
    for k in ("website","contact:website"): add_link(r, t.get(k))
    for kind in ("instagram","telegram","facebook"):
        for k in (kind,"contact:"+kind):
            if t.get(k):
                v = handle(kind, t[k])
                if v and v not in r[kind]: r[kind].append(v)
    r["email"] = [v for v in {t.get("email"),t.get("contact:email")} if v]
    r["address"] = ", ".join(v for v in (t.get("addr:street") or t.get("addr:place"), t.get("addr:housenumber")) if v) or None
    r["cuisine"] = [c.strip() for c in re.split("[;,]", t.get("cuisine","")) if c.strip()]
    r["hours"] = t.get("opening_hours")
    r["extra"] = {k:t[k] for k in ("outdoor_seating","indoor_seating","internet_access","smoking","capacity","diet:halal","takeaway","delivery","reservation","air_conditioning","wheelchair") if k in t}
    recs.append(r)
n_osm = len(recs)

for x in json.load(open(R+"overture_tashkent_restaurants.json"))["rows"]:
    b = x["bbox"]; pos = (b["ymin"], b["xmin"])
    if not district(*pos): skipped["overture: outside city"] += 1; continue
    if not (x["names"] or {}).get("primary"): skipped["overture: no name"] += 1; continue
    r = new(name=x["names"]["primary"].strip(), pos=pos, conf=x["confidence"], src=["overture:"+x["id"]+":"+next(s["dataset"] for s in x["sources"] if s["dataset"]!="Overture")])
    for q in x["phones"] or []:
        o,bd = phones(q); r["phones"] += [v for v in o if v not in r["phones"]]; r["bad_phones"] += bd
    for u in (x["websites"] or []) + (x["socials"] or []): add_link(r, u)
    r["email"] = x["emails"] or []
    r["address"] = ((x["addresses"] or [{}])[0].get("freeform") or "").strip() or None
    c = x["taxonomy"]["primary"]
    if c != "restaurant": r["cuisine"] = [c.replace("_restaurant","")]
    recs.append(r)

for r in recs: r["keys"] = {norm(v) for v in [r["name"],*r["names"].values()]} - {""}
par = list(range(len(recs)))
def find(i):
    while par[i] != i: par[i] = par[par[i]]; i = par[i]
    return i
osm_ph = collections.defaultdict(set)
for i,r in enumerate(recs[:n_osm]):
    for q in r["phones"]: osm_ph[q].add(i)
why = collections.Counter()
for i in range(len(recs)):
    for j in range(i):
        a, b = recs[i], recs[j]; D = dist(a["pos"], b["pos"]); shared = set(a["phones"]) & set(b["phones"])
        if D > 400 and not shared: continue
        s = max((sim(p,q) for p in a["keys"] for q in b["keys"]), default=0)
        w = None
        if s == 1 and D < 300: w = "same name, close"
        elif s >= .85 and D < 150 and min(len(k) for k in a["keys"] | b["keys"]) >= 5: w = "similar name, very close"
        elif shared and s >= .6 and D < 400: w = "same phone, close"
        elif shared and s >= .85 and i >= n_osm and all(len(osm_ph[q]) <= 1 for q in shared): w = "same phone and name, map pin differs"
        if w and find(i) != find(j): par[find(i)] = find(j); why[w] += 1
groups = collections.defaultdict(list)
for i in range(len(recs)): groups[find(i)].append(i)

out = []
for g in groups.values():
    g.sort(key=lambda i: (i >= n_osm, -(recs[i]["conf"] or 0))); m = dict(recs[g[0]]); m["pos"] = recs[g[0]]["pos"]
    m["phone_src"] = {q: sorted({recs[i]["src"][0].split(":")[0] for i in g if q in recs[i]["phones"]}) for i in g for q in recs[i]["phones"]}
    for i in g[1:]:
        r = recs[i]
        for k in ("phones","website","instagram","telegram","facebook","email","cuisine","src","bad_phones"): m[k] = m[k] + [v for v in r[k] if v not in m[k]]
        for k in ("address","hours"): m[k] = m[k] or r[k]
        m["names"] = {**r["names"], **m["names"]}; m["extra"] = {**r["extra"], **m["extra"]}
        m["osm_edit"] = max(filter(None,[m["osm_edit"],r["osm_edit"]]), default=None); m["conf"] = max([c for c in (m["conf"],r["conf"]) if c is not None], default=None)
    m["district"] = district(*m["pos"]); m.pop("keys"); out.append(m)
json.dump(out, open(R+"merged.json","w"), ensure_ascii=False, indent=0)
print("osm",n_osm,"overture",len(recs)-n_osm,"skipped",dict(skipped)); print("merged",dict(why)); print("result",len(out),"with phone",sum(bool(r["phones"]) for r in out),"in both",sum(any(s.startswith("osm") for s in r["src"]) and any(s.startswith("ov") for s in r["src"]) for r in out))
print("districts",collections.Counter(r["district"] for r in out)); print("biggest groups",[(len(g),[recs[i]["name"] for i in g]) for g in sorted(groups.values(),key=len,reverse=True)[:12]])
print("bad phones",[b for r in out for b in r["bad_phones"]][:60])
