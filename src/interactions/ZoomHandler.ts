import type { Viewport } from '../core/Viewport';
import { clampZoom, UZBEKISTAN_MIN_ZOOM } from '../core/MathUtils';

export class ZoomHandler {
  private element: HTMLElement;
  private viewport: Viewport;
  private onUpdate: () => void;

  private lastPinchDist = 0;
  private smoothZoomTarget: number;
  private smoothZoomId: number | null = null;

  constructor(element: HTMLElement, viewport: Viewport, onUpdate: () => void) {
    this.element = element;
    this.viewport = viewport;
    this.onUpdate = onUpdate;
    this.smoothZoomTarget = viewport.zoom;
    this.bindEvents();
  }

  private bindEvents(): void {
    this.element.addEventListener('wheel', this.onWheel, { passive: false });
    this.element.addEventListener('dblclick', this.onDblClick);
    this.element.addEventListener('touchstart', this.onTouchStart, { passive: true });
    this.element.addEventListener('touchmove', this.onTouchMove, { passive: false });
  }

  destroy(): void {
    this.element.removeEventListener('wheel', this.onWheel);
    this.element.removeEventListener('dblclick', this.onDblClick);
    this.element.removeEventListener('touchstart', this.onTouchStart);
    this.element.removeEventListener('touchmove', this.onTouchMove);
  }

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const rect = this.element.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const delta = e.deltaY > 0 ? -0.25 : 0.25;
    // Sync from viewport in case flyTo or other external code changed zoom
    this.smoothZoomTarget = clampZoom(this.viewport.zoom + delta, UZBEKISTAN_MIN_ZOOM);
    this.smoothZoomTo(this.smoothZoomTarget, sx, sy);
  };

  private onDblClick = (e: MouseEvent): void => {
    const rect = this.element.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const newZoom = clampZoom(this.viewport.zoom + (e.shiftKey ? -1 : 1), UZBEKISTAN_MIN_ZOOM);
    this.viewport.zoomAt(newZoom, sx, sy);
    this.smoothZoomTarget = newZoom;
    this.onUpdate();
  };

  private onTouchStart = (e: TouchEvent): void => {
    if (e.touches.length === 2) {
      this.lastPinchDist = this.getPinchDist(e);
    }
  };

  private onTouchMove = (e: TouchEvent): void => {
    if (e.touches.length !== 2) return;
    e.preventDefault();
    const dist = this.getPinchDist(e);
    const scale = dist / this.lastPinchDist;
    const newZoom = clampZoom(this.viewport.zoom + Math.log2(scale), UZBEKISTAN_MIN_ZOOM);
    this.viewport.zoom = newZoom;
    this.lastPinchDist = dist;
    this.smoothZoomTarget = newZoom;
    this.onUpdate();
  };

  private smoothZoomTo(target: number, sx: number, sy: number): void {
    if (this.smoothZoomId !== null) cancelAnimationFrame(this.smoothZoomId);

    const animate = () => {
      const diff = target - this.viewport.zoom;
      if (Math.abs(diff) < 0.001) {
        this.viewport.zoomAt(target, sx, sy);
        this.onUpdate();
        this.smoothZoomId = null;
        return;
      }
      this.viewport.zoomAt(this.viewport.zoom + diff * 0.2, sx, sy);
      this.onUpdate();
      this.smoothZoomId = requestAnimationFrame(animate);
    };

    this.smoothZoomId = requestAnimationFrame(animate);
  }

  private getPinchDist(e: TouchEvent): number {
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }
}
