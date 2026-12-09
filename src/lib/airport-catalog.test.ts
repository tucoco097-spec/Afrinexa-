import { describe, expect, it } from "vitest";
import { searchAirports, type Airport } from "@/lib/airport-catalog";
import { greatCircleRoute } from "@/lib/route-geometry";

const sample: Airport[] = [
  {
    id: 1,
    country: "CN",
    name: "Guangzhou Baiyun International Airport",
    municipality: "Guangzhou",
    iata: "CAN",
    icao: "ZGGG",
    ident: "ZGGG",
    type: "large_airport",
    scheduled: true,
    latitude: 23.3924,
    longitude: 113.2988,
  },
  {
    id: 2,
    country: "CM",
    name: "Douala International Airport",
    municipality: "Douala",
    iata: "DLA",
    icao: "FKKD",
    ident: "FKKD",
    type: "large_airport",
    scheduled: true,
    latitude: 4.00608,
    longitude: 9.71948,
  },
  {
    id: 3,
    country: "CM",
    name: "Remote Airstrip",
    municipality: "Village",
    iata: "",
    icao: "",
    ident: "CM-0001",
    type: "small_airport",
    scheduled: false,
    latitude: 5.25,
    longitude: 10.5,
  },
];

describe("airport catalogue search", () => {
  it("matches airport code, city, and accents without confusing countries", () => {
    expect(
      searchAirports(
        sample.filter((airport) => airport.country === "CN"),
        "can",
      ),
    ).toHaveLength(1);
    expect(
      searchAirports(
        sample.filter((airport) => airport.country === "CM"),
        "douala",
      ),
    ).toHaveLength(1);
    expect(searchAirports(sample, "baiyun")[0]?.id).toBe(1);
    expect(searchAirports(sample, "CM-0001")[0]?.id).toBe(3);
  });
});

describe("indicative great-circle route", () => {
  it("returns the exact endpoints and intermediate points", () => {
    const path = greatCircleRoute([23.3924, 113.2988], [4.00608, 9.71948], 32);
    expect(path).toHaveLength(33);
    expect(path[0]).toEqual([23.3924, 113.2988]);
    expect(path.at(-1)).toEqual([4.00608, 9.71948]);
    expect(path.some((point) => point[0] !== 23.3924 && point[0] !== 4.00608)).toBe(true);
  });
});
