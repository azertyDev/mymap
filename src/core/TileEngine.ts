import type { TileCoord } from './MathUtils';

export interface TileSource {
  url(x: number, y: number, z: number): string;
  minZoom: number;
  maxZoom: number;
  attribution: string;
  /** Full-canvas blend passes that recolor the tiles, applied in order */
  tint?: [GlobalCompositeOperation, string][];
}

const osmUrl = (x: number, y: number, z: number) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;

export const TileSources = {
  osm: {
    url: osmUrl,
    minZoom: 0,
    maxZoom: 19,
    attribution: '© OpenStreetMap contributors',
  },
  osmHot: {
    url: (x: number, y: number, z: number) => `https://a.tile.openstreetmap.fr/hot/${z}/${x}/${y}.png`,
    minZoom: 0,
    maxZoom: 19,
    attribution: '© OpenStreetMap contributors, Tiles by HOT',
  },
  satellite: {
    url: (x: number, y: number, z: number) =>
      `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
    minZoom: 0,
    maxZoom: 19,
    attribution: 'Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community',
  },
  dark: {
    url: osmUrl,
    minZoom: 0,
    maxZoom: 19,
    attribution: '© OpenStreetMap contributors',
    // Grayscale, invert, then a slight blue cast
    tint: [['saturation', '#808080'], ['difference', '#ffffff'], ['screen', '#12121f']],
  },
  light: {
    url: osmUrl,
    minZoom: 0,
    maxZoom: 19,
    attribution: '© OpenStreetMap contributors',
    tint: [['saturation', 'rgba(128,128,128,0.75)']],
  },
} satisfies Record<string, TileSource>;

export type TileSourceKey = keyof typeof TileSources;

const MAX_CACHE_SIZE = 512;

interface CacheEntry {
  image: HTMLImageElement;
  lastAccess: number;
}

export class TileEngine {
  private cache = new Map<string, CacheEntry>();
  private loading = new Set<string>();
  sourceKey: TileSourceKey;
  private onTileLoad: (() => void) | null = null;

  constructor(sourceKey: TileSourceKey = 'osm') {
    this.sourceKey = sourceKey;
  }

  get source(): TileSource {
    return TileSources[this.sourceKey];
  }

  setSource(sourceKey: TileSourceKey): void {
    this.sourceKey = sourceKey;
  }

  onLoad(callback: () => void): void {
    this.onTileLoad = callback;
  }

  getTile(coord: TileCoord): HTMLImageElement | null {
    const key = this.tileKey(coord);
    const entry = this.cache.get(key);

    if (entry) {
      entry.lastAccess = Date.now();
      return entry.image;
    }

    if (!this.loading.has(key)) {
      this.loadTile(coord, key);
    }

    return null;
  }

  /** Max zoom level that has locally cached tiles (OSM only, see scripts/download-tiles.mjs) */
  private static LOCAL_MAX_ZOOM = 10;

  private loadTile(coord: TileCoord, key: string): void {
    const { x, y, z } = coord;
    if (z < 0 || z > 20) return;
    const n = Math.pow(2, z);
    if (x < 0 || x >= n || y < 0 || y >= n) return;

    this.loading.add(key);
    const img = new Image();
    img.crossOrigin = 'anonymous';

    // Try local tile first for zoom levels that we have downloaded
    if (this.source.url === osmUrl && z <= TileEngine.LOCAL_MAX_ZOOM) {
      const localUrl = `${import.meta.env.BASE_URL}tiles/${z}/${x}/${y}.png`;
      img.src = localUrl;

      img.onload = () => {
        this.loading.delete(key);
        this.cache.set(key, { image: img, lastAccess: Date.now() });
        this.evictCache();
        this.onTileLoad?.();
      };

      img.onerror = () => {
        // Local tile not found — fall back to remote
        const remoteImg = new Image();
        remoteImg.crossOrigin = 'anonymous';
        remoteImg.src = key;

        remoteImg.onload = () => {
          this.loading.delete(key);
          this.cache.set(key, { image: remoteImg, lastAccess: Date.now() });
          this.evictCache();
          this.onTileLoad?.();
        };

        remoteImg.onerror = () => {
          this.loading.delete(key);
        };
      };
    } else {
      // No local tiles for this style or zoom — load remotely
      img.src = key;

      img.onload = () => {
        this.loading.delete(key);
        this.cache.set(key, { image: img, lastAccess: Date.now() });
        this.evictCache();
        this.onTileLoad?.();
      };

      img.onerror = () => {
        this.loading.delete(key);
      };
    }
  }

  private evictCache(): void {
    if (this.cache.size <= MAX_CACHE_SIZE) return;
    // Remove oldest entries
    const entries = [...this.cache.entries()].sort((a, b) => a[1].lastAccess - b[1].lastAccess);
    const toRemove = entries.slice(0, this.cache.size - MAX_CACHE_SIZE);
    toRemove.forEach(([k]) => this.cache.delete(k));
  }

  /** Keyed by URL so a tile still loading when the style changes can't land in the new style */
  private tileKey(coord: TileCoord): string {
    return this.source.url(coord.x, coord.y, coord.z);
  }

  get cacheSize(): number {
    return this.cache.size;
  }

  get loadingCount(): number {
    return this.loading.size;
  }
}
