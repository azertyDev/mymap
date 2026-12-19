import type { MapEngine } from '../core/MapEngine';

export function createControls(map: MapEngine): void {
  const container = map.getControlContainer();
  container.style.position = 'absolute';
  container.style.right = '16px';
  container.style.bottom = '40px';
  container.style.display = 'flex';
  container.style.flexDirection = 'column';
  container.style.gap = '8px';
  container.style.zIndex = '10';

  // Zoom In
  const zoomIn = createButton('+', 'Zoom in', () => {
    map.flyTo(map.getCenter(), map.getZoom() + 1, 250);
  });

  // Zoom Out
  const zoomOut = createButton('−', 'Zoom out', () => {
    map.flyTo(map.getCenter(), map.getZoom() - 1, 250);
  });

  // North button
  const northBtn = document.createElement('button');
  northBtn.className = 'map-control-btn';
  northBtn.title = 'Reset north';
  northBtn.innerHTML = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
      <path d="M12 2L12 22M12 2L7 8M12 2L17 8"/>
    </svg>`;
  northBtn.addEventListener('click', () => {
    map.flyTo(map.getCenter(), map.getZoom(), 400);
  });

  container.appendChild(zoomIn);
  container.appendChild(zoomOut);
  container.appendChild(northBtn);
}

function createButton(label: string, title: string, onClick: () => void): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.className = 'map-control-btn';
  btn.title = title;
  btn.textContent = label;
  btn.addEventListener('click', onClick);
  return btn;
}

export function createScaleBar(map: MapEngine, parentEl: HTMLElement): HTMLElement {
  const bar = document.createElement('div');
  bar.className = 'map-scale';
  parentEl.appendChild(bar);

  const update = () => {
    const zoom = map.getZoom();
    const lat = map.getCenter().lat;
    // meters per pixel at equator divided by latitude cosine
    const metersPerPixel =
      (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom);
    const targetWidth = 100;
    const meters = metersPerPixel * targetWidth;

    let label: string;
    if (meters >= 1000) {
      label = `${Math.round(meters / 100) / 10} km`;
    } else {
      label = `${Math.round(meters)} m`;
    }
    bar.textContent = label;
    bar.style.width = `${targetWidth}px`;
  };

  map.on('move', update);
  update();
  return bar;
}

export function createAttribution(map: MapEngine, parentEl: HTMLElement): HTMLElement {
  const attr = document.createElement('div');
  attr.className = 'map-attribution';
  const update = () => {
    attr.textContent = map.tileEngine.source.attribution;
  };
  map.on('style', update);
  update();
  parentEl.appendChild(attr);
  return attr;
}
