import type { Viewport } from './Viewport';
import type { TileEngine } from './TileEngine';
import { lngLatToPixel, lngLatToTile, TILE_SIZE } from './MathUtils';
import type { GeoJSONLayer } from '../layers/GeoJSONLayer';

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private viewport: Viewport;
  private tileEngine: TileEngine;
  private rafId: number | null = null;
  private dirty = true;
  private dpr = 1;

  private geojsonLayers: GeoJSONLayer[] = [];

  constructor(canvas: HTMLCanvasElement, viewport: Viewport, tileEngine: TileEngine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.viewport = viewport;
    this.tileEngine = tileEngine;

    tileEngine.onLoad(() => this.requestRender());
  }

  addGeoJSONLayer(layer: GeoJSONLayer) {
    this.geojsonLayers.push(layer);
    this.requestRender();
  }

  removeGeoJSONLayer(layer: GeoJSONLayer) {
    this.geojsonLayers = this.geojsonLayers.filter((l) => l !== layer);
    this.requestRender();
  }

  requestRender(): void {
    if (!this.dirty) {
      this.dirty = true;
      // Schedule render on next frame only when newly dirtied
      if (this.rafId === null) {
        this.rafId = requestAnimationFrame(() => this.renderLoop());
      }
    }
  }

  start(): void {
    this.renderLoop();
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  resize(width: number, height: number): void {
    this.dpr = window.devicePixelRatio || 1;
    this.canvas.width = width * this.dpr;
    this.canvas.height = height * this.dpr;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    // Resizing clears the canvas: redraw now, or a blank frame gets painted
    this.render();
  }

  private renderLoop = (): void => {
    if (this.dirty) {
      this.dirty = false;
      this.render();
    }
    this.rafId = requestAnimationFrame(this.renderLoop);
  };

  private render(): void {
    const { ctx, viewport, dpr } = this;
    const { width, height, zoom, center } = viewport;

    // Reset transform each frame to avoid accumulation
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { tint } = this.tileEngine.source;
    // Tinted styles recolor the background too, so start from OSM's land color
    ctx.fillStyle = tint ? '#f2efe9' : '#1a1a2e';
    ctx.fillRect(0, 0, width, height);

    const intZoom = Math.floor(zoom);
    const zoomFrac = zoom - intZoom;
    const scale = Math.pow(2, zoomFrac);

    const centerPx = lngLatToPixel(center.lng, center.lat, intZoom);
    const centerTile = lngLatToTile(center.lng, center.lat, intZoom);
    const maxTiles = Math.pow(2, intZoom);

    // Calculate how many tiles we need
    const tilesX = Math.ceil(width / (TILE_SIZE * scale)) + 2;
    const tilesY = Math.ceil(height / (TILE_SIZE * scale)) + 2;

    const startTileX = centerTile.x - Math.ceil(tilesX / 2);
    const startTileY = centerTile.y - Math.ceil(tilesY / 2);

    const tileSize = TILE_SIZE * scale;

    for (let dy = 0; dy <= tilesY + 1; dy++) {
      for (let dx = 0; dx <= tilesX + 1; dx++) {
        const tx = startTileX + dx;
        const ty = startTileY + dy;

        // Skip out-of-bounds Y tiles
        if (ty < 0 || ty >= maxTiles) continue;

        const tilePxX = tx * TILE_SIZE;
        const tilePxY = ty * TILE_SIZE;

        const screenX = width / 2 + (tilePxX - centerPx.x) * scale;
        const screenY = height / 2 + (tilePxY - centerPx.y) * scale;

        // Skip tiles fully off-screen
        if (
          screenX + tileSize < 0 ||
          screenX > width ||
          screenY + tileSize < 0 ||
          screenY > height
        ) continue;

        const wrappedTx = ((tx % maxTiles) + maxTiles) % maxTiles;
        const img = this.tileEngine.getTile({ x: wrappedTx, y: ty, z: intZoom });

        if (img) {
          ctx.drawImage(img, screenX, screenY, tileSize, tileSize);
        } else {
          // Try to show a scaled parent tile as placeholder
          this.drawFallbackTile(ctx, wrappedTx, ty, intZoom, screenX, screenY, tileSize);
        }
      }
    }

    for (const [operation, color] of tint ?? []) {
      ctx.globalCompositeOperation = operation;
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.globalCompositeOperation = 'source-over';

    // Prefetch tiles just outside viewport
    this.prefetchSurrounding(startTileX - 1, startTileY - 1, tilesX + 4, tilesY + 4, intZoom, maxTiles);

    // Render GeoJSON layers over tiles
    for (const layer of this.geojsonLayers) {
      layer.render(ctx, viewport);
    }
  }

  /** Draw a scaled parent tile when the target tile hasn't loaded yet */
  private drawFallbackTile(
    ctx: CanvasRenderingContext2D,
    tx: number, ty: number, zoom: number,
    screenX: number, screenY: number, tileSize: number
  ): void {
    // Try parent zoom levels (up to 3 levels up)
    for (let dz = 1; dz <= 3; dz++) {
      const parentZ = zoom - dz;
      if (parentZ < 0) break;

      const parentTx = Math.floor(tx / Math.pow(2, dz));
      const parentTy = Math.floor(ty / Math.pow(2, dz));
      const parentImg = this.tileEngine.getTile({ x: parentTx, y: parentTy, z: parentZ });

      if (parentImg) {
        // Calculate which portion of the parent tile to draw
        const subScale = Math.pow(2, dz);
        const subX = (tx % subScale) / subScale;
        const subY = (ty % subScale) / subScale;
        const subSize = TILE_SIZE / subScale;

        ctx.drawImage(
          parentImg,
          subX * TILE_SIZE, subY * TILE_SIZE,
          subSize, subSize,
          screenX, screenY,
          tileSize, tileSize
        );
        return;
      }
    }
  }

  /** Prefetch tiles just outside the viewport so they're ready when the user pans */
  private prefetchSurrounding(
    startX: number, startY: number,
    countX: number, countY: number,
    zoom: number, maxTiles: number
  ): void {
    for (let dy = 0; dy < countY; dy++) {
      for (let dx = 0; dx < countX; dx++) {
        const ty = startY + dy;
        if (ty < 0 || ty >= maxTiles) continue;
        const tx = ((startX + dx) % maxTiles + maxTiles) % maxTiles;
        this.tileEngine.getTile({ x: tx, y: ty, z: zoom });
      }
    }
  }
}
