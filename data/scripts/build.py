"""Final clean list: data/tashkent_restaurants.csv and .json"""
import json, csv, re, hashlib, collections, unicodedata
from common import *
from sites_check import belongs
M = json.load(open("data/raw/merged.json")); S = {r["url"]: r for r in json.load(open("data/raw/site_details.json"))}
SELLER = {"+998935551447"}                                        # domain reseller, not a restaurant
NOT_FOOD = re.compile(r"avtosalon|стройматериал|грили, мангалы|hr pro|openshop|jewelry|спецодежд|viniks|оборудовани|davronbek|куплю всё|^musaffo$|legrand|sovga|suzane group|farovonsweets|oresheek|royal_rose|wanteduz|wow concept|de pari|polufabrikat|^restaran$|^кафе кафе$|odnoklassniki", re.I)
BANQ = re.compile(r"to.?y ?xona|toyhona|туйхона|тойхона|банкет|banquet|banket|event hall|tantanalar|palace", re.I)
CATER = re.compile(r"catering|кейтеринг|доставк|delivery", re.I)
FAST = re.compile(r"burger|бургер|pizza|пицц|pitsa|doner|döner|донер|lavash|лаваш|somsa|самса|hot.?dog|kfc|fast ?food|sandwich|chicken|wopper", re.I)
FASTC = {"burger","pizza","doner_kebab","fast_food","chicken","kebab;burger","sandwich"}
use = collections.Counter(w for m in M for w in m["website"]); stats = collections.Counter(); out = []
for m in M:
    name = re.sub(r"\s+", " ", unicodedata.normalize("NFKC", m["name"]).replace("\ufffd", "")).strip()
    name = re.sub(r'^["\'“”«»,\s]+|["\'“”,\s]+$', "", name) if name.count('"') != 2 or name[0] == '"' == name[-1] else name
    if NOT_FOOD.search(name): stats["removed: not a restaurant"] += 1; continue
    if not name or not m["district"]: stats["removed: no name or outside districts"] += 1; continue
    ph = [p for p in m["phones"] if p not in SELLER]; src = {p: set(m["phone_src"].get(p, [])) for p in ph}; site = None; own = set()
    for w in m["website"]:
        s = S.get(w); st = belongs([m["name"], *m["names"].values()], s) if s else "not confirmed"; stats["website " + st] += 1
        if st != "ok": continue
        site = site or w
        for p in s["phones"]:
            if p in src: src[p].add("website")
        if use[w] == 1 and len(s["phones"]) <= 3 and not ph:
            for p in s["phones"]: ph.append(p); src[p] = {"website"}; stats["phone added from website"] += 1
        if use[w] == 1 and ph and 0 < len(s["phones"]) <= 3 and not set(ph) & set(s["phones"]):
            for p in s["phones"]: ph.append(p); src[p] = {"website"}
            own = set(s["phones"]); stats["website phone put first"] += 1
        if use[w] == 1:
            for k in ("instagram", "telegram", "facebook"):
                v = next((v for kk, v in s["links"] if kk == k), None)
                if v and not m[k]: m[k] = [v]; stats[k + " added from website"] += 1
            a = next((l["address"] for l in s["ld"] if isinstance(l.get("address"), str)), None)
            if a and not m["address"]: m["address"] = a
    osm = any(x.startswith("osm") for x in m["src"]); ov = any(x.startswith("ov") for x in m["src"])
    ph.sort(key=lambda p: (p not in own, -len(src[p]))); cu = sorted({c.lower().replace(" ", "_") for c in m["cuisine"]})
    kind = "catering_or_delivery" if CATER.search(name) else "banquet_hall" if BANQ.search(name) else "fast_food" if FAST.search(name) or set(cu) & FASTC else "restaurant"
    if not ph: lvl = "no_phone"
    elif len(src[ph[0]]) >= 2: lvl = "strong"
    elif (m["osm_edit"] or "") >= "2023" or (m["conf"] or 0) >= .8: lvl = "medium"
    else: lvl = "weak"
    sid = m["src"][0]; o = next((x for x in m["src"] if x.startswith("osm")), None)
    out.append(dict(id=hashlib.sha1(sid.encode()).hexdigest()[:10], name=name, name_uz=m["names"].get("uz"), name_ru=m["names"].get("ru"), name_en=m["names"].get("en"), kind=kind,
        phone=ph[0] if ph else None, other_phones=ph[1:], phone_reliability=lvl, district=m["district"], address=re.sub(r"\s+", " ", m["address"]) if m["address"] else None, lat=round(m["pos"][0], 6), lon=round(m["pos"][1], 6),
        cuisine=cu, opening_hours=m["hours"], website=site, instagram=(m["instagram"] or [None])[0], telegram=(m["telegram"] or [None])[0], facebook=(m["facebook"] or [None])[0], email=(m["email"] or [None])[0],
        details=m["extra"], last_updated=m["osm_edit"], sources=["OpenStreetMap"] * osm + ["Overture Maps"] * ov, source_ids=m["src"], osm_url="https://www.openstreetmap.org/" + o[4:] if o else None,
        show_on_site=bool(ph) and lvl != "weak" and kind in ("restaurant", "banquet_hall"), partner=False, booking_enabled=False))
rank = {"strong": 0, "medium": 1, "weak": 2, "no_phone": 3}
out.sort(key=lambda r: (not r["show_on_site"], rank[r["phone_reliability"]], r["name"].lower()))
json.dump(out, open("data/tashkent_restaurants.json", "w"), ensure_ascii=False, indent=1)
with open("data/tashkent_restaurants.csv", "w", newline="", encoding="utf-8-sig") as f:
    w = csv.DictWriter(f, fieldnames=list(out[0])); w.writeheader()
    for r in out:
        c = {k: "; ".join(v) if isinstance(v, list) else "; ".join(f"{a}={b}" for a, b in v.items()) if isinstance(v, dict) else v for k, v in r.items()}
        w.writerow({k: ("'" + v if isinstance(v, str) and v[:1] in "=@-" else v) for k, v in c.items()})
if __name__ == "__main__":
    C = lambda k: dict(collections.Counter(r[k] for r in out)); print(len(out), dict(stats)); print(C("kind"), C("phone_reliability"), C("show_on_site"))
    sh = [r for r in out if r["show_on_site"]]; print("shown:", len(sh), {k: sum(bool(r[k]) for r in sh) for k in ("address","opening_hours","cuisine","website","instagram","telegram","facebook","email")})
