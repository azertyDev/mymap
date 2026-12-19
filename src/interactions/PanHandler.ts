import type { Viewport } from '../core/Viewport';

export class PanHandler {
  private element: HTMLElement;
  private viewport: Viewport;
  private onUpdate: () => void;

  private isDragging = false;
  private lastX = 0;
  private lastY = 0;
  private velX = 0;
  private velY = 0;
  private inertiaId: number | null = null;

  constructor(element: HTMLElement, viewport: Viewport, onUpdate: () => void) {
    this.element = element;
    this.viewport = viewport;
    this.onUpdate = onUpdate;
    this.bindEvents();
  }

  private bindEvents(): void {
    this.element.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    this.element.addEventListener('touchstart', this.onTouchStart, { passive: true });
    this.element.addEventListener('touchmove', this.onTouchMove, { passive: false });
    this.element.addEventListener('touchend', this.onTouchEnd);
  }

  destroy(): void {
    this.element.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.element.removeEventListener('touchstart', this.onTouchStart);
    this.element.removeEventListener('touchmove', this.onTouchMove);
    this.element.removeEventListener('touchend', this.onTouchEnd);
  }

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    this.startDrag(e.clientX, e.clientY);
    this.element.style.cursor = 'grabbing';
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.isDragging) return;
    this.doDrag(e.clientX, e.clientY);
  };

  private onMouseUp = (): void => {
    if (!this.isDragging) return;
    this.endDrag();
    this.element.style.cursor = 'grab';
  };

  private onTouchStart = (e: TouchEvent): void => {
    if (e.touches.length !== 1) return;
    this.startDrag(e.touches[0].clientX, e.touches[0].clientY);
  };

  private onTouchMove = (e: TouchEvent): void => {
    if (!this.isDragging || e.touches.length !== 1) return;
    e.preventDefault();
    this.doDrag(e.touches[0].clientX, e.touches[0].clientY);
  };

  private onTouchEnd = (): void => {
    this.endDrag();
  };

  private startDrag(x: number, y: number): void {
    this.isDragging = true;
    this.lastX = x;
    this.lastY = y;
    this.velX = 0;
    this.velY = 0;
    if (this.inertiaId !== null) {
      cancelAnimationFrame(this.inertiaId);
      this.inertiaId = null;
    }
  }

  private doDrag(x: number, y: number): void {
    const dx = x - this.lastX;
    const dy = y - this.lastY;
    this.velX = dx * 0.8 + this.velX * 0.2;
    this.velY = dy * 0.8 + this.velY * 0.2;
    this.viewport.panBy(dx, dy);
    this.lastX = x;
    this.lastY = y;
    this.onUpdate();
  }

  private endDrag(): void {
    this.isDragging = false;
    this.startInertia();
  }

  private startInertia(): void {
    const decay = 0.92;
    const threshold = 0.1;

    const step = () => {
      this.velX *= decay;
      this.velY *= decay;
      if (Math.abs(this.velX) < threshold && Math.abs(this.velY) < threshold) {
        this.inertiaId = null;
        return;
      }
      this.viewport.panBy(this.velX, this.velY);
      this.onUpdate();
      this.inertiaId = requestAnimationFrame(step);
    };

    this.inertiaId = requestAnimationFrame(step);
  }
}
