import type { MapEngine } from '../core/MapEngine';
import type { LngLat } from '../core/MathUtils';
// Explicit extension so scripts/permalink.test.mjs can run this file in plain Node
import { TileSources, type TileSourceKey } from '../core/TileEngine.ts';

export interface Permalink {
  zoom: number;
  center: LngLat;
  style?: TileSourceKey;
}

/** Parse "#zoom/lat/lng/style"; null if it isn't a map link. Range limits are the viewport's job. */
export function parsePermalink(hash: string): Permalink | null {
  const match = hash.match(/^#(\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)(?:\/(\w+))?$/);
  if (!match) return null;
  const [, zoom, lat, lng, style] = match;
  return {
    zoom: Number(zoom),
    center: { lng: Number(lng), lat: Number(lat) },
    style: style && Object.hasOwn(TileSources, style) ? (style as TileSourceKey) : undefined,
  };
}

/** Keep the address bar pointing at the current view, and follow links opened in the same tab */
export function syncPermalink(map: MapEngine): void {
  let timer: ReturnType<typeof setTimeout>;
  const update = () => {
    // Debounced: browsers throttle replaceState, and moves fire every frame
    clearTimeout(timer);
    timer = setTimeout(() => {
      const { lng, lat } = map.getCenter();
      history.replaceState(null, '', `#${map.getZoom().toFixed(2)}/${lat.toFixed(5)}/${lng.toFixed(5)}/${map.getStyle()}`);
    }, 300);
  };
  map.on('move', update);
  map.on('style', update);

  window.addEventListener('hashchange', () => {
    const link = parsePermalink(location.hash);
    if (!link) return;
    if (link.style) map.setStyle(link.style);
    map.flyTo(link.center, link.zoom);
  });
}
