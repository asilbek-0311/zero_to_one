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
curl --data-urlencode "data@data/scripts/tashkent.overpassql" https://overpass-api.de/api/interpreter -o data/raw/osm_tashkent_restaurants.json
uv run --no-project --python 3.11 --with pyarrow python data/scripts/fetch_overture.py
python3 data/scripts/merge.py && python3 data/scripts/fetch_sites.py && python3 data/scripts/build.py
```

## On the website
`pnpm listings:import` puts every place into the `listings` table of the database in `.env`, with all the details. Guests see the rows with `is_visible`: restaurants and banquet halls with a phone we trust, without doubles.

- Run it again after the data changes. It adds new places and refreshes the facts. It never changes `is_visible` of a place that is already there.
- A restaurant signs up: set `is_visible` to false and create the restaurant in `/platform`. It leaves the phone list and becomes bookable.
- A restaurant asks to be removed: set `is_visible` to false.
- The website picks up changes within an hour, or straight away after a deploy.
