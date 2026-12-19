import type { MapEngine } from '../core/MapEngine';
import type { TileSourceKey } from '../core/TileEngine';

export interface StyleOption {
  key: TileSourceKey;
  label: string;
  preview: string;
}

const STYLES: StyleOption[] = [
  { key: 'dark', label: 'Dark', preview: '#1a1a2e' },
  { key: 'light', label: 'Light', preview: '#f5f5f0' },
  { key: 'osm', label: 'Street', preview: '#e8d5b0' },
  { key: 'satellite', label: 'Satellite', preview: '#2d4a2d' },
];

export function createStyleSwitcher(map: MapEngine, parentEl: HTMLElement): HTMLElement {
  const panel = document.createElement('div');
  panel.className = 'style-switcher';

  STYLES.forEach(({ key, label, preview }) => {
    const btn = document.createElement('button');
    btn.className = 'style-btn';
    btn.dataset.style = key;
    btn.innerHTML = `
      <div class="style-preview" style="background:${preview}"></div>
      <span>${label}</span>`;

    btn.addEventListener('click', () => map.setStyle(key));

    panel.appendChild(btn);
  });

  const updateActive = () => {
    panel.querySelectorAll<HTMLElement>('.style-btn').forEach((b) => b.classList.toggle('active', b.dataset.style === map.getStyle()));
  };
  map.on('style', updateActive);
  updateActive();
  parentEl.appendChild(panel);
  return panel;
}
