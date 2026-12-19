"""Read contact facts (phone, email, social links, address, hours) from restaurants' own websites.
Home page plus up to 2 contact pages per site, robots.txt respected, no photos or texts copied."""
import json, re, ssl, time, html, urllib.request, urllib.robotparser, socket, ipaddress
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin, urlparse
from common import phones, link
UA = "restaurant-list-builder/1.0"
ctx = ssl.create_default_context()
def public(u):
    h = urlparse(u).hostname
    try: return all(ipaddress.ip_address(a[4][0]).is_global for a in socket.getaddrinfo(h, None))
    except Exception: return False
def get(u):
    if not public(u): raise OSError("host not found")
    with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA, "Accept-Language": "uz,ru,en"}), timeout=15, context=ctx) as r:
        if "html" not in r.headers.get("Content-Type", ""): raise ValueError("not a web page")
        b = r.read(1500000); return r.geturl(), b.decode(r.headers.get_content_charset() or "utf-8", "replace")
def ld(o, acc):
    if isinstance(o, list): [ld(v, acc) for v in o]
    elif isinstance(o, dict):
        t = o.get("@type"); t = t if isinstance(t, list) else [t]
        if any(str(v) in ("Restaurant","FoodEstablishment","LocalBusiness","CafeOrCoffeeShop","BarOrPub","Organization") for v in t):
            a = o.get("address"); acc.append({"type": t[0], "name": o.get("name"), "phone": o.get("telephone"), "address": a.get("streetAddress") if isinstance(a, dict) else a, "hours": o.get("openingHours"), "cuisine": o.get("servesCuisine"), "price": o.get("priceRange")})
        [ld(v, acc) for v in o.values()]
def facts(u, s):
    text = html.unescape(re.sub(r"(?s)<[^>]+>", " ", re.sub(r"(?is)<(script|style)\b.*?</\1>", " ", s)))
    f = {"phones": [], "links": [], "emails": [], "ld": []}
    heads = re.findall(r"(?is)<title[^>]*>(.*?)</title>", s)[:1] + re.findall(r'(?i)<meta[^>]+(?:property|name)=["\'](?:og:site_name|og:title|description)["\'][^>]+content=["\']([^"\']*)', s)[:3] + re.findall(r"(?is)<h1[^>]*>(.*?)</h1>", s)[:2]
    f["heads"] = [html.unescape(re.sub(r"<[^>]+>", " ", h)).strip()[:200] for h in heads]
    f["food_words"] = len(re.findall(r"ресторан|restoran|restaurant|меню|menu|кухн|taom|oshxona|чайхан|choyxona", text.lower())); f["bad_words"] = len(re.findall(r"mostbet|casino|казино|1xbet|betting|букмекер|domain (?:is )?for sale|домен прода", s.lower()))
    for m in re.findall(r'href=["\']tel:([^"\']+)', s, re.I) + re.findall(r"\+?\s?998[\s\-()]*\d{2}[\s\-()]*\d{3}[\s\-]*\d{2}[\s\-]*\d{2}", text):
        f["phones"] += [p for p in phones(html.unescape(m).replace("%20", " "))[0] if p not in f["phones"]]
    for h in re.findall(r'href=["\']([^"\']+)', s):
        h = html.unescape(h)
        if h.lower().startswith("mailto:"):
            e = h[7:].split("?")[0].strip()
            if "@" in e and e not in f["emails"]: f["emails"].append(e)
        elif h.startswith("http"):
            k, v = link(h)
            if k in ("instagram", "telegram", "facebook") and not re.search(r"/(share|sharer|p|reel|explore|stories|tr|plugins|dialog|iv)([/?.]|$)", v) and urlparse(v).path.strip("/") and [k, v] not in f["links"]: f["links"].append([k, v])
    for b in re.findall(r'(?is)<script[^>]+application/ld\+json[^>]*>(.*?)</script>', s):
        try: ld(json.loads(b), f["ld"])
        except Exception: pass
    cont = []
    for h, a in re.findall(r'(?is)<a\b[^>]*href=["\']([^"\'#]+)["\'][^>]*>(.*?)</a>', s):
        n = urljoin(u, html.unescape(h)); t = re.sub("<[^>]+>", "", a).lower()
        if urlparse(n).hostname == urlparse(u).hostname and re.search(r"contact|kontakt|контакт|aloqa|bog.?lan", n.lower() + " " + t) and n not in cont and n.rstrip("/") != u.rstrip("/"): cont.append(n)
    return f, cont[:2]
def site(u):
    r = {"url": u, "ok": False, "pages": [], "phones": [], "links": [], "emails": [], "ld": []}
    try:
        p = urlparse(u); root = f"{p.scheme}://{p.netloc}"; rp = urllib.robotparser.RobotFileParser()
        try:
            _, txt = None, urllib.request.urlopen(urllib.request.Request(root + "/robots.txt", headers={"User-Agent": UA}), timeout=10, context=ctx).read(200000).decode("utf-8", "replace") if public(u) else ""
            rp.parse(txt.splitlines())
        except Exception: rp.parse([])
        todo = [u]; first = True
        while todo:
            v = todo.pop(0)
            if not rp.can_fetch(UA, v):
                if first: r["error"] = "robots.txt says no"
                first = False; continue
            try: fin, s = get(v)
            except Exception as e:
                if first: raise
                continue
            f, cont = facts(fin, s); r["pages"].append(fin); r["ok"] = True
            if first: r["heads"], r["food_words"], r["bad_words"] = f["heads"], f["food_words"], f["bad_words"]
            if first: todo = cont; first = False
            for k in ("phones", "links", "emails", "ld"): r[k] += [x for x in f[k] if x not in r[k]]
            time.sleep(1)
    except Exception as e: r["error"] = f"{type(e).__name__}: {e}"[:120]
    return r
if __name__ == "__main__":
    urls = sorted({w for m in json.load(open("data/raw/merged.json")) for w in m["website"]})
    print("sites", len(urls), flush=True)
    with ThreadPoolExecutor(12) as ex: res = list(ex.map(site, urls))
    json.dump(res, open("data/raw/site_details.json", "w"), ensure_ascii=False, indent=0)
    import collections
    print("opened", sum(r["ok"] for r in res), "with phone", sum(bool(r["phones"]) for r in res), "with social", sum(bool(r["links"]) for r in res), "with structured data", sum(bool(r["ld"]) for r in res))
    print(collections.Counter(re.sub(r"[\d:].*", "", r.get("error", "ok"))[:45] for r in res).most_common(14))
    print("many phones", [(r["url"], len(r["phones"])) for r in res if len(r["phones"]) > 5])
