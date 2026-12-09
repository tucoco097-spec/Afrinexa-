#!/usr/bin/env python3
"""Build Afrinexa's compact worldwide airport catalog from OurAirports CSVs.

Source data is public domain; OurAirports states that its data has no guarantee
of accuracy or fitness for use. Regenerate before release with:
    python3 scripts/update-airport-catalog.py
"""
from __future__ import annotations

import csv
import datetime as dt
import io
import json
import urllib.request
from pathlib import Path

BASE_URL = "https://raw.githubusercontent.com/davidmegginson/ourairports-data/main"
AIRPORTS_URL = f"{BASE_URL}/airports.csv"
COUNTRIES_URL = f"{BASE_URL}/countries.csv"
OUTPUT = Path(__file__).resolve().parents[1] / "public" / "data" / "airports.json"
AIRPORT_TYPES = {"large_airport", "medium_airport", "small_airport"}


def download(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "Afrinexa-airport-catalog/1.0"})
    with urllib.request.urlopen(request, timeout=90) as response:
        return response.read()


def main() -> None:
    countries_csv = download(COUNTRIES_URL).decode("utf-8-sig")
    countries = [
        {"code": row["code"], "name": row["name"]}
        for row in csv.DictReader(io.StringIO(countries_csv))
        if row.get("code") and row.get("name")
    ]
    airports_csv = download(AIRPORTS_URL).decode("utf-8-sig")
    airports = []
    for row in csv.DictReader(io.StringIO(airports_csv)):
        if row.get("type") not in AIRPORT_TYPES or not row.get("iso_country"):
            continue
        try:
            latitude = float(row["latitude_deg"])
            longitude = float(row["longitude_deg"])
            airport_id = int(row["id"])
        except (KeyError, TypeError, ValueError):
            continue
        if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
            continue
        airports.append(
            {
                "id": airport_id,
                "country": row["iso_country"],
                "name": row.get("name") or "Aéroport sans nom",
                "municipality": row.get("municipality") or "",
                "iata": row.get("iata_code") or "",
                "icao": row.get("icao_code") or "",
                "ident": row.get("ident") or "",
                "type": row["type"],
                "scheduled": row.get("scheduled_service") == "yes",
                "latitude": latitude,
                "longitude": longitude,
            }
        )

    airports.sort(
        key=lambda airport: (
            airport["country"],
            not airport["scheduled"],
            {"large_airport": 0, "medium_airport": 1, "small_airport": 2}[airport["type"]],
            airport["name"].casefold(),
            airport["id"],
        )
    )
    included_countries = {airport["country"] for airport in airports}
    countries = sorted(
        (country for country in countries if country["code"] in included_countries),
        key=lambda country: country["name"].casefold(),
    )
    payload = {
        "generatedAt": dt.datetime.now(dt.timezone.utc).date().isoformat(),
        "source": "OurAirports",
        "sourceUrl": "https://ourairports.com/data/",
        "countries": countries,
        "airports": airports,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Wrote {len(airports):,} airports in {len(countries)} countries to {OUTPUT}")


if __name__ == "__main__":
    main()
