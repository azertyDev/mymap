import type { LngLat, Point } from './MathUtils';
import {
  lngLatToPixel,
  pixelToLngLat,
  clampZoom,
  clampLngLat,
  lerp,
  easeInOutCubic,
  TILE_SIZE,
  UZBEKISTAN_BOUNDS,
  UZBEKISTAN_MIN_ZOOM,
} from './MathUtils';

export interface ViewportOptions {
  center: LngLat;
  zoom: number;
}

export class Viewport {
  center: LngLat;
  zoom: number;
  width: number = 0;
  height: number = 0;

  private animationId: number | null = null;

  constructor(options: ViewportOptions) {
    this.zoom = clampZoom(options.zoom, UZBEKISTAN_MIN_ZOOM);
    this.center = clampLngLat(options.center, UZBEKISTAN_BOUNDS);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  /** Convert geographic coordinate to screen pixel */
  lngLatToScreen(lng: number, lat: number): Point {
    const centerPx = lngLatToPixel(this.center.lng, this.center.lat, this.zoom);
    const targetPx = lngLatToPixel(lng, lat, this.zoom);
    return {
      x: this.width / 2 + (targetPx.x - centerPx.x),
      y: this.height / 2 + (targetPx.y - centerPx.y),
    };
  }

  /** Convert screen pixel to geographic coordinate */
  screenToLngLat(screenX: number, screenY: number): LngLat {
    const centerPx = lngLatToPixel(this.center.lng, this.center.lat, this.zoom);
    const worldX = centerPx.x + (screenX - this.width / 2);
    const worldY = centerPx.y + (screenY - this.height / 2);
    return pixelToLngLat(worldX, worldY, this.zoom);
  }

  /** Pan the map by screen pixel delta */
  panBy(dx: number, dy: number): void {
    const centerPx = lngLatToPixel(this.center.lng, this.center.lat, this.zoom);
    const newLngLat = pixelToLngLat(centerPx.x - dx, centerPx.y - dy, this.zoom);
    this.center = clampLngLat(newLngLat, UZBEKISTAN_BOUNDS);
  }

  /** Zoom keeping a screen point fixed */
  zoomAt(newZoom: number, screenX: number, screenY: number): void {
    const geoPoint = this.screenToLngLat(screenX, screenY);
    this.zoom = clampZoom(newZoom, UZBEKISTAN_MIN_ZOOM);
    // After zoom, recalculate center so geoPoint stays at same screen position
    const centerPx = lngLatToPixel(geoPoint.lng, geoPoint.lat, this.zoom);
    const newCenterPx = {
      x: centerPx.x - (screenX - this.width / 2),
      y: centerPx.y - (screenY - this.height / 2),
    };
    this.center = clampLngLat(pixelToLngLat(newCenterPx.x, newCenterPx.y, this.zoom), UZBEKISTAN_BOUNDS);
  }

  /** Animated fly-to */
  flyTo(target: { center: LngLat; zoom: number }, durationMs = 800, onUpdate?: () => void): void {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
    }

    const startCenter = { ...this.center };
    const startZoom = this.zoom;
    const startTime = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / durationMs, 1);
      const e = easeInOutCubic(t);

      this.center = clampLngLat(
        {
          lng: lerp(startCenter.lng, target.center.lng, e),
          lat: lerp(startCenter.lat, target.center.lat, e),
        },
        UZBEKISTAN_BOUNDS
      );
      this.zoom = lerp(startZoom, clampZoom(target.zoom, UZBEKISTAN_MIN_ZOOM), e);

      onUpdate?.();

      if (t < 1) {
        this.animationId = requestAnimationFrame(animate);
      } else {
        this.animationId = null;
      }
    };

    this.animationId = requestAnimationFrame(animate);
  }

  /** Get tile resolution scale — how many world pixels per screen pixel */
  getResolution(): number {
    return Math.pow(2, this.zoom) * TILE_SIZE;
  }
}
