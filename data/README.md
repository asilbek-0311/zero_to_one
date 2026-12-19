# Tashkent restaurants

Collected 18 December 2026. Tashkent city only.

- `tashkent_restaurants.csv`: open in Excel or Google Sheets
- `tashkent_restaurants.json`: same data, for the website

## Key columns
- `show_on_site`: true = restaurant or banquet hall with a usable phone number
- `phone_reliability`: `strong` (two sources agree), `medium` (recent or high-confidence source), `weak` (old or low-confidence, call first), `no_phone`
- `partner`, `booking_enabled`: all false. Set both to true when a restaurant signs.

## Sources and credit (must appear on the website)
> Restaurant data © OpenStreetMap contributors (ODbL), Overture Maps Foundation

- OpenStreetMap: Open Database License, https://www.openstreetmap.org/copyright. If you publish this database or an improved version of it, share it under the same licence.
- Overture Maps places, release 2026-12-16.0: CDLA-Permissive-2.0. Some rows come from Foursquare under Apache-2.0 and were changed here (cleaned and merged). See https://docs.overturemaps.org/attribution
- Contact facts from restaurants' own public websites. No photos, reviews or descriptions were copied.

Not used: Google Maps, Yandex Maps, 2GIS.

## Rebuild
```
curl --data-urlencode "data@scripts/tashkent.overpassql" https://overpass-api.de/api/interpreter -o data/raw/osm_tashkent_restaurants.json
uv run --no-project --python 3.11 --with pyarrow python scripts/fetch_overture.py
python3 scripts/merge.py && python3 scripts/fetch_sites.py && python3 scripts/build.py
```
