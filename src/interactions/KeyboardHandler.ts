import type { Viewport } from '../core/Viewport';
import { clampZoom, UZBEKISTAN_MIN_ZOOM } from '../core/MathUtils';

export class KeyboardHandler {
  private container: HTMLElement;
  private viewport: Viewport;
  private onMove: () => void;
  private PAN_STEP = 100;

  constructor(container: HTMLElement, viewport: Viewport, onMove: () => void) {
    this.container = container;
    this.viewport = viewport;
    this.onMove = onMove;

    // We attach it to document to catch keys even if map doesn't have strict focus,
    // but check if we are inside the container or body.
    document.addEventListener('keydown', this.handleKeyDown);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    // Only act if focus is on the map or body
    if (!this.container.contains(document.activeElement) && document.activeElement !== document.body) {
      return;
    }

    const panAmount = e.shiftKey ? this.PAN_STEP * 2 : this.PAN_STEP;
    let handled = false;

    switch (e.key) {
      case 'ArrowLeft':
        this.viewport.panBy(panAmount, 0);
        handled = true;
        break;
      case 'ArrowRight':
        this.viewport.panBy(-panAmount, 0);
        handled = true;
        break;
      case 'ArrowUp':
        this.viewport.panBy(0, panAmount);
        handled = true;
        break;
      case 'ArrowDown':
        this.viewport.panBy(0, -panAmount);
        handled = true;
        break;
      case '+':
      case '=':
        this.viewport.zoom = clampZoom(this.viewport.zoom + (e.shiftKey ? 2 : 1), UZBEKISTAN_MIN_ZOOM);
        handled = true;
        break;
      case '-':
      case '_':
        this.viewport.zoom = clampZoom(this.viewport.zoom - (e.shiftKey ? 2 : 1), UZBEKISTAN_MIN_ZOOM);
        handled = true;
        break;
    }

    if (handled) {
      e.preventDefault(); // Prevent page scrolling
      this.onMove();
    }
  };

  destroy(): void {
    document.removeEventListener('keydown', this.handleKeyDown);
  }
}
