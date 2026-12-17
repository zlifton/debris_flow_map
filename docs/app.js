// app.js - debris-flow viewer, v0.1. Plain JavaScript, no build step.

// Hazard colors for the USGS layers, keyed on the combined-hazard label at 24 mm/h.
const HAZARD = ['match', ['get', 'H_24mmh_LG'],
  'Low', '#e3d340', 'Moderate', '#ef9a2b', 'High', '#d02f2f', '#8a8a8a'];
const HAZARD_SWATCH = 'linear-gradient(90deg, #e3d340, #ef9a2b, #d02f2f)';
const USGS_NOTE = 'Only the 24 mm/h scenario fields are shown (the scenario mapped in the report). ' +
  'Full attribute tables: USGS data release, https://doi.org/10.5066/P13GTMAX.';

const GROUPS = [
  'Observed, July 2026',
  'USGS 2024 hazard model (modeled, not observed)',
  'Context',
];

// Listed bottom to top: this is also the drawing order.
const LAYERS = [
  { id: 'basins', group: GROUPS[1], title: 'Basin combined hazard, 24 mm/h', type: 'fill',
    swatch: HAZARD_SWATCH, note: USGS_NOTE, paint: { 'fill-color': HAZARD, 'fill-opacity': 0.3 } },
  { id: 'segments', group: GROUPS[1], title: 'Channel segment combined hazard, 24 mm/h', type: 'line',
    swatch: HAZARD_SWATCH, note: USGS_NOTE, paint: { 'line-color': HAZARD, 'line-width': 1.3 } },
  { id: 'perimeter', group: GROUPS[2], title: 'Wapiti fire perimeter (2024)', type: 'line', on: true,
    swatch: '#333333', paint: { 'line-color': '#333333', 'line-width': 2, 'line-dasharray': [3, 2] } },
  { id: 'paths', group: GROUPS[0], title: 'Debris-flow paths (from satellite imagery)', type: 'line', on: true,
    swatch: '#6a2c91', paint: { 'line-color': '#6a2c91', 'line-width': 2.5 } },
  { id: 'deposits', group: GROUPS[0], title: 'Debris-flow deposits (ground-mapped)', type: 'fill', on: true,
    swatch: '#0b6fb8', paint: { 'fill-color': '#0b6fb8', 'fill-opacity': 0.6, 'fill-outline-color': '#08436f' } },
];

const status = document.getElementById('status');
const attrs = {}; // attrs[layerId] -> Map(fid -> full attribute set)

const map = new maplibregl.Map({
  container: 'map',
  attributionControl: false,
  bounds: [[-115.24, 44.14], [-115.09, 44.29]],
  fitBoundsOptions: { padding: 30 },
  style: {
    version: 8,
    sources: {
      osm: {
        type: 'raster', tileSize: 256, maxzoom: 19,
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      },
    },
    layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
  },
});
map.addControl(new maplibregl.AttributionControl({
  compact: true,
  customAttribution: 'Debris-flow mapping: Idaho Geological Survey; hazard model: USGS (King and others, 2025)',
}));
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
map.addControl(new maplibregl.ScaleControl(), 'bottom-left');

// Load a layer's GeoJSON once, and put it just under the next layer above it.
async function ensureLayer(layer, index) {
  if (map.getSource(layer.id)) return;
  const res = await fetch(`data/${layer.id}.geojson`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  attrs[layer.id] = new Map(data.features.map((f) => [f.properties.fid, f.properties]));
  map.addSource(layer.id, { type: 'geojson', data });
  const above = LAYERS.slice(index + 1).find((l) => map.getLayer(l.id));
  map.addLayer({ id: layer.id, source: layer.id, type: layer.type, paint: layer.paint }, above && above.id);
}

function showError(layer, err) {
  status.textContent = `Could not load "${layer.title}" (${err.message}). ` +
    'Run the map from a local server: python -m http.server -d docs';
}

// Layer panel: one checkbox per layer, grouped.
const panel = document.getElementById('layers');
GROUPS.forEach((group) => {
  const set = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = group;
  set.append(legend);
  LAYERS.forEach((layer, index) => {
    if (layer.group !== group) return;
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = !!layer.on;
    const sw = document.createElement('span');
    sw.className = 'swatch';
    sw.style.background = layer.swatch;
    sw.setAttribute('aria-hidden', 'true');
    label.append(box, sw, layer.title);
    set.append(label);
    box.addEventListener('change', async () => {
      status.textContent = '';
      try {
        if (box.checked) await ensureLayer(layer, index);
        map.setLayoutProperty(layer.id, 'visibility', box.checked ? 'visible' : 'none');
      } catch (err) {
        box.checked = false;
        showError(layer, err);
      }
    });
  });
  panel.append(set);
});
if (window.innerWidth < 700) document.getElementById('panel').open = false;

map.on('load', () => {
  LAYERS.forEach((layer, index) => {
    if (layer.on) ensureLayer(layer, index).catch((err) => showError(layer, err));
  });
});

// Find visible features near a point (6 px tolerance so thin lines are easy to hit).
function featuresAt(point) {
  const r = 6;
  const ids = LAYERS.map((l) => l.id).filter(
    (id) => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none');
  if (!ids.length) return [];
  return map.queryRenderedFeatures(
    [[point.x - r, point.y - r], [point.x + r, point.y + r]], { layers: ids });
}

// Popup content is built with textContent so data values can never act as HTML.
function popupContent(layer, props) {
  const box = document.createElement('div');
  const title = document.createElement('h3');
  title.textContent = layer.title;
  const table = document.createElement('table');
  Object.entries(props).forEach(([key, value]) => {
    const row = table.insertRow();
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = key;
    row.append(th);
    const td = row.insertCell();
    const empty = value === null || value === undefined || value === '';
    td.textContent = empty ? '(no value)' : value;
    if (empty) td.className = 'empty';
  });
  box.append(title, table);
  const notes = ['fid and fields ending in _calc were added by this project\'s script.'];
  if (layer.note) notes.push(layer.note);
  notes.forEach((text) => {
    const p = document.createElement('p');
    p.className = 'note';
    p.textContent = text;
    box.append(p);
  });
  return box;
}

map.on('click', (e) => {
  const hit = featuresAt(e.point)[0];
  if (!hit) return;
  const layer = LAYERS.find((l) => l.id === hit.layer.id);
  const props = attrs[layer.id].get(hit.properties.fid);
  new maplibregl.Popup({ maxWidth: '22rem' })
    .setLngLat(e.lngLat).setDOMContent(popupContent(layer, props)).addTo(map);
});

map.on('mousemove', (e) => {
  map.getCanvas().style.cursor = featuresAt(e.point).length ? 'pointer' : '';
});
