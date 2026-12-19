"""Shared cleaning helpers."""
import re, math, json, difflib, unicodedata
from urllib.parse import urlparse

CODES = {"20","33","50","55","70","71","77","78","87","88","90","91","93","94","95","97","98","99"}

def phones(raw):
    """Return (valid +998 numbers, pieces that could not be read)."""
    ok, bad = [], []
    for part in re.split(r"[;,/]| or ", raw or ""):
        d = re.sub(r"\D", "", part)
        if not d or len(d) <= 5: continue                      # short codes such as 1089
        if len(d) == 12 and d.startswith("998"): n = d[3:]
        elif len(d) == 9: n = d
        elif len(d) == 7 and d[0] == "2": n = "71" + d         # old 7-digit Tashkent landline
        else: bad.append(part.strip()); continue
        if n[:2] in CODES:
            v = "+998" + n
            if v not in ok: ok.append(v)
        else: bad.append(part.strip())
    return ok, bad

TR = dict(zip("абвгдежзийклмнопрстуфхцчшщъыьэюяёўқғҳ",
    ["a","b","v","g","d","e","j","z","i","y","k","l","m","n","o","p","r","s","t","u","f","x","ts","ch","sh","sh","","i","","e","yu","ya","yo","o","q","g","h"]))
NOISE = {"restaurant","restoran","restorani","restorant","restoranı","restaurants","kafe","cafe","coffee","bar","the","milliy","taomlar","oshxonasi","oshxona","tashkent","toshkent","uz","lounge","family","oilaviy","chayxana","choyxona","i","and","va","gril","grill","bistro","banketniy","zal","bankuet","natsionalnaya","kuxnya","national","meals","milliy","taomlari","markazi","kuxni","meathouse","steakhouse"}

def norm(name):
    s = "".join(TR.get(c, c) for c in (name or "").lower())
    s = "".join(c for c in unicodedata.normalize("NFKD", s.replace("ı", "i")) if not unicodedata.combining(c))
    s = re.sub(r"[ʻʼ‘’'`´\"«»“”]", "", s)
    s = s.replace("kh", "x").replace("ph", "f").replace("ck", "k").replace("w", "v")
    s = re.sub(r"[^0-9a-z\u00c0-\uffff]+", " ", s).strip()
    t = s.split(); core = [w for w in t if w not in NOISE]
    return " ".join(core or t)

def sim(a, b):
    if not a or not b: return 0
    if a == b: return 1
    A, B = a.split(), b.split()
    r = difflib.SequenceMatcher(None, a.replace(" ", ""), b.replace(" ", "")).ratio()
    short, long_ = (A, B) if len(A) <= len(B) else (B, A)
    if set(short) <= set(long_) and len("".join(short)) >= 5: r = max(r, 0.9)
    return r

def dist(a, b):
    la, lo, lb, lp = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((lb-la)/2)**2 + math.cos(la)*math.cos(lb)*math.sin((lp-lo)/2)**2
    return 12742000 * math.asin(math.sqrt(h))

def inside(lat, lon, segs):
    c = False
    for (y1, x1), (y2, x2) in segs:
        if (y1 > lat) != (y2 > lat) and lon < (x2-x1)*(lat-y1)/(y2-y1)+x1: c = not c
    return c

SOCIAL = {"instagram.com":"instagram","facebook.com":"facebook","fb.me":"facebook","fb.com":"facebook","t.me":"telegram","telegram.me":"telegram"}
NOT_OWN = ("drive.google","google.","goo.gl","yandex.","2gis.","tripadvisor","afisha.uz","booking.com","youtube.","youtu.be","vk.com","ok.ru","twitter.","x.com","tiktok.","linktr.ee","wa.me","whatsapp","foursquare","wolt.com","uzumtezkor","express24","glovo","hh.ru","olx.uz","goldenpages","yellowpages")

def link(url):
    """Classify a link: (kind, clean url)."""
    u = (url or "").strip().split(" ")[0]
    if not u: return None, None
    if u.startswith("@"): return "telegram", "https://t.me/" + u[1:]
    if not re.match(r"https?://", u): u = "http://" + u
    h = (urlparse(u).hostname or "").lower()
    h = re.sub(r"^(www|m|web|business|ru-ru|uz-uz)\.", "", h)
    if h in SOCIAL: return SOCIAL[h], re.sub(r"\?.*$", "", u).rstrip("/")
    if not h or "." not in h or any(n in h for n in NOT_OWN): return None, None
    return "website", u

def handle(kind, v):
    """OSM often stores only a user name."""
    v = v.strip()
    if "/" in v or v.startswith("http"): return link(v)[1]
    return {"instagram":"https://instagram.com/","telegram":"https://t.me/","facebook":"https://facebook.com/"}[kind] + v.lstrip("@")
