import type { Viewport } from '../core/Viewport';

export interface GeoJSONFeature {
  type: 'Feature';
  geometry: {
    type: 'Point' | 'LineString' | 'Polygon';
    coordinates: any[];
  };
  properties?: any;
}

export interface GeoJSONFeatureCollection {
  type: 'FeatureCollection';
  features: GeoJSONFeature[];
}

export interface GeoJSONLayerOptions {
  data: GeoJSONFeatureCollection;
  style?: {
    color?: string;
    fillColor?: string;
    weight?: number;
    opacity?: number;
    fillOpacity?: number;
  };
  onRequestRender?: () => void;
}

export class GeoJSONLayer {
  private data: GeoJSONFeatureCollection;
  private style: NonNullable<GeoJSONLayerOptions['style']>;
  private onRequestRender?: () => void;

  constructor(options: GeoJSONLayerOptions) {
    this.data = options.data;
    this.style = {
      color: '#3388ff',
      fillColor: '#3388ff',
      weight: 3,
      opacity: 1,
      fillOpacity: 0.2,
      ...options.style,
    };
    this.onRequestRender = options.onRequestRender;
  }

  setData(data: GeoJSONFeatureCollection) {
    this.data = data;
    this.onRequestRender?.();
  }

  setStyle(style: GeoJSONLayerOptions['style']) {
    this.style = { ...this.style, ...style };
    this.onRequestRender?.();
  }

  render(ctx: CanvasRenderingContext2D, viewport: Viewport) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const feature of this.data.features) {
      if (!feature.geometry) continue;

      const { type, coordinates } = feature.geometry;

      if (type === 'LineString') {
        this.renderLineString(ctx, viewport, coordinates, false);
      } else if (type === 'Polygon') {
        for (const ring of coordinates) {
          this.renderLineString(ctx, viewport, ring, true);
        }
      }
      // Points can be skipped for now since we have MarkerLayer
    }
  }

  private renderLineString(
    ctx: CanvasRenderingContext2D,
    viewport: Viewport,
    coordinates: number[][],
    isPolygon: boolean
  ) {
    if (coordinates.length === 0) return;

    ctx.beginPath();
    
    // Move to the first point
    const firstScreen = viewport.lngLatToScreen(coordinates[0][0], coordinates[0][1]);
    ctx.moveTo(firstScreen.x, firstScreen.y);

    // Line to subsequent points
    for (let i = 1; i < coordinates.length; i++) {
        // GeoJSON uses [lng, lat]
        const screen = viewport.lngLatToScreen(coordinates[i][0], coordinates[i][1]);
        ctx.lineTo(screen.x, screen.y);
    }

    if (isPolygon) {
      ctx.closePath();
      ctx.fillStyle = this.hexToRgba(this.style.fillColor!, this.style.fillOpacity!);
      ctx.fill();
    }

    ctx.strokeStyle = this.hexToRgba(this.style.color!, this.style.opacity!);
    ctx.lineWidth = this.style.weight!;
    ctx.stroke();
  }

  private hexToRgba(hex: string, alpha: number): string {
    const r = parseInt(hex.slice(1, 3), 16) || 0;
    const g = parseInt(hex.slice(3, 5), 16) || 0;
    const b = parseInt(hex.slice(5, 7), 16) || 0;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
}
