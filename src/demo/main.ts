import { MapEngine } from '../core/MapEngine';
import { createControls, createScaleBar, createAttribution } from '../ui/Controls';
import { createStyleSwitcher } from '../ui/StyleSwitcher';
import { parsePermalink, syncPermalink } from '../ui/Permalink';
import { createSearchBox } from '../ui/SearchBox';

interface Place {
  name: string;
  description: string;
  lng: number;
  lat: number;
  zoom?: number;
  emoji: string;
}

const PLACES: Place[] = [
  { name: 'Tashkent', description: 'Capital of Uzbekistan', lng: 69.2401, lat: 41.2995, zoom: 13, emoji: '🏙️' },
  { name: 'Samarkand', description: 'Ancient Silk Road city', lng: 66.9597, lat: 39.6542, zoom: 13, emoji: '🕌' },
  { name: 'Bukhara', description: 'Historic old city', lng: 64.4167, lat: 39.7747, zoom: 13, emoji: '⭐' },
  { name: 'Registan', description: 'UNESCO World Heritage', lng: 66.9758, lat: 39.6549, zoom: 16, emoji: '🌟' },
  { name: 'Khiva', description: 'Walled inner city Itchan Kala', lng: 60.3639, lat: 41.3775, zoom: 14, emoji: '🏰' },
  { name: 'Fergana Valley', description: 'Fertile agricultural region', lng: 71.7864, lat: 40.3864, zoom: 11, emoji: '🌿' },
];

export function initDemo(): void {
  const link = parsePermalink(location.hash);
  const map = new MapEngine({
    container: 'map',
    center: link?.center ?? { lng: 64.5, lat: 40.5 },
    zoom: link?.zoom ?? 5.5,
    style: link?.style ?? 'dark',
  });
  syncPermalink(map);

  // Add controls
  createControls(map);
  createScaleBar(map, document.getElementById('map')!);
  createAttribution(map, document.getElementById('map')!);

  // Style switcher
  const uiPanel = document.getElementById('ui-panel')!;
  createStyleSwitcher(map, uiPanel);

  // Sidebar toggle
  const sidebarToggle = document.getElementById('sidebar-toggle')!;
  const app = document.querySelector('.app')!;
  // index.html has already restored the saved state
  sidebarToggle.setAttribute('aria-expanded', String(!app.classList.contains('sidebar-closed')));
  sidebarToggle.addEventListener('click', () => {
    const closed = app.classList.toggle('sidebar-closed');
    sidebarToggle.setAttribute('aria-expanded', String(!closed));
    localStorage.setItem('sidebar-closed', String(closed));
  });

  // Search box
  createSearchBox(map, document.getElementById('search-container')!);

  // Add markers for all places
  PLACES.forEach((place) => {
    map.addMarker({
      lngLat: { lng: place.lng, lat: place.lat },
      html: `<div class="marker-custom">
        <div class="marker-icon">${place.emoji}</div>
        <div class="marker-pulse"></div>
      </div>`,
      popup: `<div class="popup-content">
        <strong>${place.name}</strong>
        <p>${place.description}</p>
      </div>`,
      onClick: () => {
        map.flyTo({ lng: place.lng, lat: place.lat }, place.zoom || 13, 1200);
      },
    });
  });

  // Add a GeoJSON route between Tashkent and Samarkand
  map.addGeoJSONLayer({
    data: {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: [
              [69.2401, 41.2995], // Tashkent
              [68.78, 40.85],     // Intermediate point
              [66.9597, 39.6542], // Samarkand
            ],
          },
          properties: { name: 'Silk Road Route' },
        },
      ],
    },
    style: {
      color: '#fbbf24', // Amber
      weight: 4,
      opacity: 0.8,
    },
  });

  // Place cards
  const cardList = document.getElementById('place-list')!;
  PLACES.forEach((place) => {
    const card = document.createElement('div');
    card.className = 'place-card';
    card.innerHTML = `
      <div class="place-emoji">${place.emoji}</div>
      <div class="place-info">
        <div class="place-name">${place.name}</div>
        <div class="place-desc">${place.description}</div>
      </div>
      <div class="place-arrow">→</div>`;

    card.addEventListener('click', () => {
      map.flyTo({ lng: place.lng, lat: place.lat }, place.zoom || 13, 1000);
      cardList.querySelectorAll('.place-card').forEach((c) => c.classList.remove('active'));
      card.classList.add('active');
    });

    cardList.appendChild(card);
  });

  // Stats
  const statsEl = document.getElementById('map-stats')!;
  const updateStats = () => {
    const center = map.getCenter();
    statsEl.innerHTML = `
      <span>Lng: ${center.lng.toFixed(4)}</span>
      <span>Lat: ${center.lat.toFixed(4)}</span>
      <span>Zoom: ${map.getZoom().toFixed(2)}</span>
      <span>Tiles: ${map.getCacheSize()}</span>`;
  };
  map.on('move', updateStats);
  updateStats();
}
