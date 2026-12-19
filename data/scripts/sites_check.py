"""Decide which websites really belong to the restaurant. Lists below were reviewed by eye on 2026-12-18."""
from urllib.parse import urlparse
from common import norm
CONFIRMED = {"dunyosaroyi.uz","bekgroup.uz","12tashkent.uz","gosht.uz","blackangus.uz","tarnov.uz","timekeeper.uz","ronipizza.uz","tkh-rest.uz","kosebasi.com","sushibyamina.uz","thechoyxona.uz","kfc.com.uz","ergashmeathouse.delever.uz","a-ristorante1.ps.me"}
WRONG = {"marakanda.uz","openshop.uz","viniks.net","davronbek.com","induction.pro","resto.uz","tanovar.uz","rings.uz","portnoy.uz","simma.uz","dllp.uz","musaffo.uz","puteshestvennik.uz","arrowsparrows.com","l.instagram.com","is.gd","deeplink.hoverlanding.com"}
BAD = ("sotiladi","продаёт","продает","for sale","redemption","coming soon","mostbet","1win","1xbet","kazino","casino","казино","успешно запущен","мехнат","mehnat")
def belongs(names, s):
    h = (urlparse(s["url"]).hostname or "").lower().replace("www.", "")
    if h in WRONG: return "not theirs"
    if not s["ok"]: return "dead" if "host not found" in s.get("error", "") else "could not open"
    heads = " ".join(s.get("heads", []) + [str(l.get("name") or "") for l in s["ld"]])
    if s.get("bad_words") or any(b in heads.lower() for b in BAD): return "taken over or for sale"
    if h in CONFIRMED: return "ok"
    page = h in ("taplink.cc", "myurls.co") or h.endswith("taplink.ws")
    if page and s["pages"] and urlparse(s["pages"][0]).path.strip("/") == "" and h == "taplink.cc": return "dead"
    flat = norm(heads).replace(" ", "") + norm(s["url"]).replace(" ", "") * page
    for n in names:
        core = [w for w in norm(n).split() if len(w) >= 3]
        if core and (page or s.get("food_words", 0)) and ("".join(core) in flat or max(core, key=len) in flat and len(max(core, key=len)) >= 4): return "ok"
    return "not confirmed"
