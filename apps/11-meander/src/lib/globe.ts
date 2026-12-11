// The globe's size and the schools' places on the sphere. Pure, no DOM. The spinning projection is in ./spin.
import type { LatLon } from "./content";

export type Vec3 = [number, number, number];

const D = Math.PI / 180;
/** Globe radius and centre on the 1440 × 900 stage (handoff "Size"). Phase 4 (L56): 398 and 468 (was 410 and 456), so the
 * sphere's top clears the header. With a card open the globe moves left to make room for it. */
export const R = 398;
export const centre = (hasCard: boolean): [number, number] => [hasCard ? 500 : 720, 468];

/** A school's latitude and longitude as a point on the unit sphere. */
export const vec = ([lat, lon]: LatLon): Vec3 => [
  Math.cos(lat * D) * Math.sin(lon * D),
  Math.sin(lat * D),
  Math.cos(lat * D) * Math.cos(lon * D),
];
