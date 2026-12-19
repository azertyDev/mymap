/** Geographic coordinate */
export interface LngLat {
  lng: number;
  lat: number;
}

/** Screen pixel coordinate */
export interface Point {
  x: number;
  y: number;
}

/** Tile coordinate */
export interface TileCoord {
  x: number;
  y: number;
  z: number;
}

export const TILE_SIZE = 256;
export const MAX_ZOOM = 20;
export const MIN_ZOOM = 1;

/** Convert longitude/latitude to tile coordinates at a given zoom level */
export function lngLatToTile(lng: number, lat: number, zoom: number): { x: number; y: number } {
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return { x: Math.max(0, Math.min(n - 1, x)), y: Math.max(0, Math.min(n - 1, y)) };
}

/** Convert tile coordinates to lng/lat (top-left corner of tile) */
export function tileToLngLat(x: number, y: number, zoom: number): LngLat {
  const n = Math.pow(2, zoom);
  const lng = (x / n) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n)));
  const lat = (latRad * 180) / Math.PI;
  return { lng, lat };
}

/** Convert lng/lat to pixel coordinates in the world at a given zoom */
export function lngLatToPixel(lng: number, lat: number, zoom: number): Point {
  const scale = Math.pow(2, zoom) * TILE_SIZE;
  const x = ((lng + 180) / 360) * scale;
  const latRad = (lat * Math.PI) / 180;
  const y =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * scale;
  return { x, y };
}

/** Convert world pixel to lng/lat */
export function pixelToLngLat(px: number, py: number, zoom: number): LngLat {
  const scale = Math.pow(2, zoom) * TILE_SIZE;
  const lng = (px / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * py) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lng, lat };
}

/** Clamp zoom to valid range */
export function clampZoom(z: number, minZ: number = MIN_ZOOM, maxZ: number = MAX_ZOOM): number {
  return Math.max(minZ, Math.min(maxZ, z));
}

/** Geographic Bounding Box */
export interface BoundingBox {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
}

export const UZBEKISTAN_BOUNDS: BoundingBox = {
  minLng: 55.9977, // West (Karakalpakstan)
  minLat: 37.1772, // South (Termez)
  maxLng: 73.1346, // East (Andijan)
  maxLat: 45.6010, // North (Aral Sea)
};

export const UZBEKISTAN_MIN_ZOOM = 5;

/** Clamp LngLat to within a bounding box */
export function clampLngLat(center: LngLat, bounds: BoundingBox): LngLat {
  return {
    lng: Math.max(bounds.minLng, Math.min(bounds.maxLng, center.lng)),
    lat: Math.max(bounds.minLat, Math.min(bounds.maxLat, center.lat)),
  };
}

/** Linear interpolation */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Easing function — ease in-out cubic */
export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
