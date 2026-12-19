"""Read the Tashkent slice of Overture Maps places (CDLA-Permissive-2.0 / Apache-2.0).
Run: uv run --no-project --python 3.11 --with pyarrow python scripts/fetch_overture.py"""
import json, pyarrow.dataset as ds, pyarrow.compute as pc
from pyarrow import fs
REL = "2026-12-16.0"
W, S, E, N = 69.10, 41.15, 69.46, 41.44
s3 = fs.S3FileSystem(anonymous=True, region="us-west-2")
d = ds.dataset(f"overturemaps-us-west-2/release/{REL}/theme=places/type=place/", filesystem=s3, format="parquet")
print(d.schema.names)
f = (pc.field("bbox", "xmin") > W) & (pc.field("bbox", "xmax") < E) & (pc.field("bbox", "ymin") > S) & (pc.field("bbox", "ymax") < N)
cols = [c for c in d.schema.names if c != "geometry"]
t = d.to_table(filter=f, columns=cols)
rows = [r for r in t.to_pylist() if "restaurant" in ((r.get("taxonomy") or {}).get("hierarchy") or [])]
json.dump({"release": REL, "rows": rows}, open("data/raw/overture_tashkent_restaurants.json", "w"), ensure_ascii=False, default=str)
print(len(rows))
