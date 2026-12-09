import type { Coordinates } from "@/components/site/ShipmentMap";

/** Return sampled points along the great-circle arc between two endpoints. */
export function greatCircleRoute(
  start: Coordinates,
  end: Coordinates,
  segments = 48,
): Coordinates[] {
  const radians = Math.PI / 180;
  const degrees = 180 / Math.PI;
  const toVector = ([latitude, longitude]: Coordinates): [number, number, number] => {
    const lat = latitude * radians;
    const lon = longitude * radians;
    return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
  };
  const first = toVector(start);
  const last = toVector(end);
  const dot = Math.max(
    -1,
    Math.min(1, first[0] * last[0] + first[1] * last[1] + first[2] * last[2]),
  );
  const omega = Math.acos(dot);
  const points: Coordinates[] = [];
  let previousLongitude = start[1];

  for (let index = 0; index <= segments; index += 1) {
    const fraction = index / segments;
    let x: number;
    let y: number;
    let z: number;
    if (omega < 1e-8) {
      x = first[0];
      y = first[1];
      z = first[2];
    } else if (Math.abs(Math.sin(omega)) < 1e-8) {
      const latitude = start[0] + (end[0] - start[0]) * fraction;
      const longitude = start[1] + (end[1] - start[1]) * fraction;
      points.push([latitude, longitude]);
      continue;
    } else {
      const a = Math.sin((1 - fraction) * omega) / Math.sin(omega);
      const b = Math.sin(fraction * omega) / Math.sin(omega);
      x = a * first[0] + b * last[0];
      y = a * first[1] + b * last[1];
      z = a * first[2] + b * last[2];
    }
    const latitude = Math.atan2(z, Math.hypot(x, y)) * degrees;
    let longitude = Math.atan2(y, x) * degrees;
    while (longitude - previousLongitude > 180) longitude -= 360;
    while (longitude - previousLongitude < -180) longitude += 360;
    previousLongitude = longitude;
    points.push([latitude, longitude]);
  }
  points[0] = start;
  points[points.length - 1] = end;
  return points;
}
