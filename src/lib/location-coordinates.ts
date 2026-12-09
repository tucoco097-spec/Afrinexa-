export type Coordinates = [number, number];

const CITY_CENTROIDS: { match: readonly string[]; coordinates: Coordinates }[] = [
  // OpenStreetMap city reference point: https://wiki.openstreetmap.org/wiki/Guangzhou
  { match: ["guangzhou", "china"], coordinates: [23.07, 113.15] },
  { match: ["guangzhou", "chine"], coordinates: [23.07, 113.15] },
  // OpenStreetMap city node 732125487: https://cm.geoview.info/douala,732125487n
  { match: ["douala", "cameroon"], coordinates: [4.04294, 9.7062] },
  { match: ["douala", "cameroun"], coordinates: [4.04294, 9.7062] },
];

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Returns a city-level reference coordinate for an illustrative route only.
 * Never use this as a shipment's live or confirmed position.
 */
export function approximateCityCoordinates(location: string): Coordinates | null {
  const normalized = normalize(location);
  const match = CITY_CENTROIDS.find((city) =>
    city.match.every((term) => normalized.includes(term)),
  );
  return match ? [...match.coordinates] : null;
}
