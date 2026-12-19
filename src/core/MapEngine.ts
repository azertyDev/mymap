import { Viewport } from './Viewport';
import { TileEngine } from './TileEngine';
import type { TileSourceKey } from './TileEngine';
import { Renderer } from './Renderer';
import { PanHandler } from '../interactions/PanHandler';
import { ZoomHandler } from '../interactions/ZoomHandler';
import { KeyboardHandler } from '../interactions/KeyboardHandler';
import { MarkerLayer } from '../layers/MarkerLayer';
import type { MarkerOptions } from '../layers/MarkerLayer';
import { GeoJSONLayer } from '../layers/GeoJSONLayer';
import type { GeoJSONLayerOptions } from '../layers/GeoJSONLayer';
import type { LngLat } from './MathUtils';

export interface MapOptions {
  container: string | HTMLElement;
  center?: LngLat;
  zoom?: number;
  style?: TileSourceKey;
}

export class MapEngine {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private overlayContainer: HTMLElement;
  private controlContainer: HTMLElement;

  readonly viewport: Viewport;
  readonly tileEngine: TileEngine;
  private renderer: Renderer;
  readonly markerLayer: MarkerLayer;

  private panHandler: PanHandler;
  private zoomHandler: ZoomHandler;
  private keyboardHandler: KeyboardHandler;

  private onMoveCallbacks: Array<() => void> = [];
  private onStyleCallbacks: Array<() => void> = [];

  constructor(options: MapOptions) {
    // Resolve container
    const el =
      typeof options.container === 'string'
        ? (document.getElementById(options.container) as HTMLElement)
        : options.container;
    if (!el) throw new Error(`Map container not found: ${options.container}`);
    this.container = el;
    this.container.style.position = 'relative';
    this.container.style.overflow = 'hidden';
    this.container.style.cursor = 'grab';
    this.container.style.userSelect = 'none';

    // Create canvas
    this.canvas = document.createElement('canvas');
    this.canvas.style.display = 'block';
    this.canvas.style.position = 'absolute';
    this.canvas.style.inset = '0';
    this.container.appendChild(this.canvas);

    // Overlay for markers
    this.overlayContainer = document.createElement('div');
    this.overlayContainer.className = 'map-overlay';
    this.container.appendChild(this.overlayContainer);

    // Control container
    this.controlContainer = document.createElement('div');
    this.controlContainer.className = 'map-controls';
    this.container.appendChild(this.controlContainer);

    // Init core
    this.viewport = new Viewport({
      center: options.center || { lng: 69.2401, lat: 41.2995 },
      zoom: options.zoom || 12,
    });

    this.tileEngine = new TileEngine(options.style || 'dark');
    this.renderer = new Renderer(this.canvas, this.viewport, this.tileEngine);
    this.markerLayer = new MarkerLayer(this.overlayContainer, this.viewport);

    // Interactions
    this.panHandler = new PanHandler(this.container, this.viewport, () => {
      this.renderer.requestRender();
      this.onMoveCallbacks.forEach((cb) => cb());
    });
    this.zoomHandler = new ZoomHandler(this.container, this.viewport, () => {
      this.renderer.requestRender();
      this.onMoveCallbacks.forEach((cb) => cb());
    });

    // Keyboard
    this.keyboardHandler = new KeyboardHandler(this.container, this.viewport, () => {
      this.renderer.requestRender();
      this.onMoveCallbacks.forEach((cb) => cb());
    });

    // Start
    this.handleResize();
    this.resizeObserver.observe(this.container);
    this.renderer.start();
    this.markerLayer.startTracking();
  }

  private handleResize = (): void => {
    const { width, height } = this.container.getBoundingClientRect();
    this.viewport.resize(width, height);
    this.renderer.resize(width, height);
    this.markerLayer.updatePositions();
  };

  private resizeObserver = new ResizeObserver(this.handleResize);

  /** Add a marker */
  addMarker(options: MarkerOptions): HTMLElement {
    return this.markerLayer.addMarker(options);
  }

  /** Remove a marker returned by addMarker */
  removeMarker(el: HTMLElement): void {
    this.markerLayer.removeMarker(el);
  }

  /** Fly to coordinates */
  flyTo(center: LngLat, zoom?: number, duration = 800): void {
    this.viewport.flyTo(
      { center, zoom: zoom ?? this.viewport.zoom },
      duration,
      () => {
        this.renderer.requestRender();
        this.onMoveCallbacks.forEach((cb) => cb());
      }
    );
  }

  /** Add a GeoJSON layer */
  addGeoJSONLayer(options: GeoJSONLayerOptions): GeoJSONLayer {
    const layer = new GeoJSONLayer({
      ...options,
      onRequestRender: () => this.renderer.requestRender(),
    });
    this.renderer.addGeoJSONLayer(layer);
    return layer;
  }

  /** Remove a GeoJSON layer */
  removeGeoJSONLayer(layer: GeoJSONLayer): void {
    this.renderer.removeGeoJSONLayer(layer);
  }

  /** Change tile style */
  setStyle(style: TileSourceKey): void {
    this.tileEngine.setSource(style);
    this.renderer.requestRender();
    this.onStyleCallbacks.forEach((cb) => cb());
  }

  /** Get control container element */
  getControlContainer(): HTMLElement {
    return this.controlContainer;
  }

  /** Register a callback for map moves or style changes */
  on(event: 'move' | 'style', callback: () => void): void {
    (event === 'move' ? this.onMoveCallbacks : this.onStyleCallbacks).push(callback);
  }

  /** Get current state */
  getCenter(): LngLat { return { ...this.viewport.center }; }
  getZoom(): number { return this.viewport.zoom; }
  getStyle(): TileSourceKey { return this.tileEngine.sourceKey; }
  getCacheSize(): number { return this.tileEngine.cacheSize; }

  /** Destroy map */
  destroy(): void {
    this.renderer.stop();
    this.markerLayer.stopTracking();
    this.panHandler.destroy();
    this.zoomHandler.destroy();
    this.keyboardHandler.destroy();
    this.resizeObserver.disconnect();
    this.container.innerHTML = '';
  }
}
