import type { Viewport } from '../core/Viewport';
import type { LngLat } from '../core/MathUtils';

export interface MarkerOptions {
  lngLat: LngLat;
  html?: string;
  popup?: string;
  className?: string;
  onClick?: (lngLat: LngLat) => void;
}

export class MarkerLayer {
  private container: HTMLElement;
  private viewport: Viewport;
  private markers: Array<{ options: MarkerOptions; el: HTMLElement; popup: HTMLElement | null }> = [];
  private rafId: number | null = null;

  constructor(container: HTMLElement, viewport: Viewport) {
    this.container = container;
    this.viewport = viewport;

    this.container.style.position = 'absolute';
    this.container.style.inset = '0';
    this.container.style.pointerEvents = 'none';
    this.container.style.overflow = 'hidden';
  }

  addMarker(options: MarkerOptions): HTMLElement {
    const el = document.createElement('div');
    el.className = `map-marker ${options.className || ''}`;
    el.style.position = 'absolute';
    el.style.pointerEvents = 'all';
    el.style.cursor = 'pointer';
    el.style.transform = 'translate(-50%, -100%)';
    el.style.transition = 'transform 0.15s ease, filter 0.15s ease';
    el.innerHTML =
      options.html ||
      `<div class="marker-default">
        <div class="marker-pin"></div>
        <div class="marker-shadow"></div>
      </div>`;

    let popupEl: HTMLElement | null = null;
    if (options.popup) {
      popupEl = document.createElement('div');
      popupEl.className = 'map-popup';
      popupEl.innerHTML = options.popup;
      popupEl.style.display = 'none';
      this.container.appendChild(popupEl);
    }

    el.addEventListener('mouseenter', () => {
      el.style.transform = 'translate(-50%, -100%) scale(1.2)';
      el.style.filter = 'drop-shadow(0 4px 16px rgba(99,102,241,0.6))';
      if (popupEl) popupEl.style.display = 'block';
    });

    el.addEventListener('mouseleave', () => {
      el.style.transform = 'translate(-50%, -100%) scale(1)';
      el.style.filter = 'none';
      if (popupEl) popupEl.style.display = 'none';
    });

    el.addEventListener('click', () => {
      options.onClick?.(options.lngLat);
    });

    this.container.appendChild(el);
    this.markers.push({ options, el, popup: popupEl });
    this.updatePositions();
    return el;
  }

  removeMarker(el: HTMLElement): void {
    const index = this.markers.findIndex((m) => m.el === el);
    if (index === -1) return;
    const [{ popup }] = this.markers.splice(index, 1);
    el.remove();
    popup?.remove();
  }

  clearMarkers(): void {
    this.markers.forEach(({ el, popup }) => {
      el.remove();
      popup?.remove();
    });
    this.markers = [];
  }

  updatePositions(): void {
    this.markers.forEach(({ options, el, popup }) => {
      const screen = this.viewport.lngLatToScreen(options.lngLat.lng, options.lngLat.lat);
      el.style.left = `${screen.x}px`;
      el.style.top = `${screen.y}px`;

      if (popup) {
        popup.style.left = `${screen.x}px`;
        popup.style.top = `${screen.y - 60}px`;
      }
    });
  }

  startTracking(): void {
    const update = () => {
      this.updatePositions();
      this.rafId = requestAnimationFrame(update);
    };
    this.rafId = requestAnimationFrame(update);
  }

  stopTracking(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
