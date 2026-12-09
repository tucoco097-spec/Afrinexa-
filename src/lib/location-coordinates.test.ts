import { describe, expect, it } from "vitest";
import { approximateCityCoordinates } from "./location-coordinates";

describe("approximateCityCoordinates", () => {
  it("resolves Guangzhou only to a city reference point", () => {
    expect(approximateCityCoordinates("Guangzhou, Chine")).toEqual([23.07, 113.15]);
  });

  it("resolves Douala only to a city reference point", () => {
    expect(approximateCityCoordinates("Douala, Cameroun")).toEqual([4.04294, 9.7062]);
  });

  it("does not guess coordinates for unknown locations", () => {
    expect(approximateCityCoordinates("Port inconnu, pays inconnu")).toBeNull();
  });
});
