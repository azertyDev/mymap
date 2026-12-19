import type { MapEngine } from '../core/MapEngine';

interface NominatimResult {
  display_name: string;
  lat: string;
  lon: string;
}

export function createSearchBox(map: MapEngine, parentEl: HTMLElement): HTMLElement {
  const form = document.createElement('form');
  form.className = 'search-wrapper';
  form.innerHTML = `
    <input type="search" class="search-input" placeholder="Search for a place..." aria-label="Search for a place" enterkeyhint="search" />
    <button type="submit" class="map-control-btn" title="Search" aria-label="Search">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>
      </svg>
    </button>
    <div class="search-dropdown" role="status"></div>`;
  parentEl.appendChild(form);

  const input = form.querySelector('input')!;
  const button = form.querySelector('button')!;
  const dropdown = form.querySelector<HTMLElement>('.search-dropdown')!;

  const cache = new Map<string, NominatimResult[]>();
  let marker: HTMLElement | null = null;

  // Search only on submit: Nominatim bans search-as-you-type
  // https://operations.osmfoundation.org/policies/nominatim/
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (q && !button.disabled) search(q);
  });

  input.addEventListener('input', () => {
    hideDropdown();
    if (!input.value) removeMarker();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault(); // Keep the query: browsers clear search inputs on Escape
      hideDropdown();
      input.blur();
    }
  });

  document.addEventListener('click', (e) => {
    if (!form.contains(e.target as Node)) hideDropdown();
  });

  function hideDropdown(): void {
    dropdown.style.display = 'none';
  }

  function removeMarker(): void {
    if (marker) map.removeMarker(marker);
    marker = null;
  }

  function showMessage(text: string): void {
    const message = document.createElement('div');
    message.className = 'search-message';
    message.textContent = text;
    dropdown.replaceChildren(message);
    dropdown.style.display = 'block';
  }

  async function search(query: string): Promise<void> {
    button.disabled = true;
    showMessage('Searching…');
    try {
      let results = cache.get(query);
      if (!results) {
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5&countrycodes=uz`;
        const res = await fetch(url, { headers: { 'Accept-Language': 'en' } });
        if (!res.ok) throw new Error(`Nominatim responded with ${res.status}`);
        results = (await res.json()) as NominatimResult[];
        cache.set(query, results);
      }
      renderResults(results);
    } catch (err) {
      console.error('Search failed', err);
      showMessage('Search failed. Check your connection and try again.');
    } finally {
      button.disabled = false;
    }
  }

  function renderResults(results: NominatimResult[]): void {
    if (!results.length) {
      showMessage('Nothing found in Uzbekistan.');
      return;
    }

    dropdown.replaceChildren(...results.map((r) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'search-item';
      item.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
          <circle cx="12" cy="10" r="3"/>
        </svg>
        <span></span>`;
      item.querySelector('span')!.textContent = r.display_name;
      item.addEventListener('click', () => selectResult(r));
      return item;
    }));
    dropdown.style.display = 'block';
  }

  function selectResult(r: NominatimResult): void {
    const lngLat = { lng: parseFloat(r.lon), lat: parseFloat(r.lat) };
    const name = r.display_name.split(',')[0];

    // Names are user-edited OSM data and popups take HTML, so escape via textContent
    const popup = document.createElement('div');
    popup.className = 'popup-content';
    popup.appendChild(document.createElement('strong')).textContent = name;

    removeMarker();
    marker = map.addMarker({
      lngLat,
      html: '<div class="marker-custom"><div class="marker-icon">📍</div><div class="marker-pulse"></div></div>',
      popup: popup.outerHTML,
    });
    map.flyTo(lngLat, 14, 800);
    input.value = name;
    hideDropdown();
  }

  return form;
}
