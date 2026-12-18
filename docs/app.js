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

const MRMS_NOTE = 'Radar-based estimate on 0.01-degree cells (about 1 km), not a gauge measurement. ' +
  'Cells under 3 mm are drawn transparent. Source: NOAA MRMS MultiSensor QPE 3-hour, Pass 1.';

// Listed bottom to top: this is also the drawing order.
const LAYERS = [
  { id: 'sbs', group: GROUPS[2], title: 'Burn severity, provisional satellite estimate (2024)', type: 'image',
    swatch: 'linear-gradient(90deg, #efedf5, #807dba, #4a1486)',
    note: 'dNBR 6-class product from the initial assessment (Provisional IA), 30 m pixels. Not the final, field-adjusted BAER soil burn severity map. No popups.',
    paint: { 'raster-opacity': 0.7, 'raster-resampling': 'nearest' } },
  { id: 'mrms', group: GROUPS[0], title: 'Radar rainfall, 3 h to 6 PM MDT July 22 (NOAA MRMS)', type: 'fill',
    swatch: 'linear-gradient(90deg, #e8f3b8, #5cbfc9, #3a5ea8)', note: MRMS_NOTE,
    paint: { 'fill-opacity': 0.7, 'fill-color': ['step', ['get', 'precip_mm_3h'], 'rgba(0,0,0,0)',
      3, '#e8f3b8', 6, '#bfe6b8', 9, '#8fd4c0', 12, '#5cbfc9', 15, '#3d9fcc', 18, '#3a7fc4', 21, '#3a5ea8'] } },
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

const OSM_CREDIT = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
// First entry is the default. All are free and need no API key.
const BASEMAPS = [
  { id: 'topo', title: 'OpenTopoMap (terrain)', maxzoom: 17,
    tiles: ['https://tile.opentopomap.org/{z}/{x}/{y}.png'],
    attribution: `${OSM_CREDIT}, SRTM; style &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)` },
  { id: 'osm', title: 'OpenStreetMap', maxzoom: 19,
    tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], attribution: OSM_CREDIT },
  { id: 'usgstopo', title: 'USGS Topo', maxzoom: 16,
    tiles: ['https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}'],
    attribution: 'USGS The National Map' },
  { id: 'usgsimagery', title: 'USGS Imagery', maxzoom: 16,
    tiles: ['https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}'],
    attribution: 'USDA, USGS The National Map: Orthoimagery' },
];

// One raster layer per basemap; only the selected one is visible (hidden ones load no tiles).
function baseStyle() {
  const sources = {};
  const layers = [];
  BASEMAPS.forEach((b, i) => {
    sources[b.id] = { type: 'raster', tileSize: 256, tiles: b.tiles, maxzoom: b.maxzoom, attribution: b.attribution };
    layers.push({ id: `base-${b.id}`, type: 'raster', source: b.id,
      layout: { visibility: i === 0 ? 'visible' : 'none' } });
  });
  return { version: 8, sources, layers };
}

const status = document.getElementById('status');
const attrs = {}; // attrs[layerId] -> Map(fid -> full attribute set)

const VIEW = { bounds: [[-115.24, 44.14], [-115.09, 44.29]], fitBoundsOptions: { padding: 30 } };
const EMPTY_STYLE = { version: 8, sources: {}, layers: [] };

// Three stacked maps share one camera (see index.html):
//   baseMap  (bottom)  basemap, plus the left-hand image
//   rightMap (middle)  the right-hand image, clipped by CSS to the right of the swipe line
//   map      (top)     transparent: vector layers, popups, controls and all mouse/touch input
const map = new maplibregl.Map({ container: 'map', attributionControl: false, style: EMPTY_STYLE, ...VIEW });
const baseMap = new maplibregl.Map({ container: 'map-base', attributionControl: false,
  interactive: false, style: baseStyle(), ...VIEW });
const rightMap = new maplibregl.Map({ container: 'map-right', attributionControl: false,
  interactive: false, style: EMPTY_STYLE, ...VIEW });

function syncCamera() {
  const camera = { center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() };
  baseMap.jumpTo(camera);
  rightMap.jumpTo(camera);
}
map.on('move', syncCamera);
map.on('load', syncCamera);

// Credits line replaces MapLibre's attribution control, because the basemap lives in another map.
const state = { basemap: BASEMAPS[0].id, planet: false };
function updateCredits() {
  const base = BASEMAPS.find((b) => b.id === state.basemap).attribution;
  document.getElementById('credits').innerHTML = [
    base,
    state.planet ? 'Imagery &copy; 2026 Planet Labs Inc.' : '',
    'Data: Idaho Geological Survey; USGS (King and others, 2025); NOAA MRMS; USGS/USDA Forest Service burn severity',
  ].filter(Boolean).join(' | ');
}
updateCredits();
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
map.addControl(new maplibregl.ScaleControl(), 'bottom-left');

// Load a layer's GeoJSON once, and put it just under the next layer above it.
async function ensureLayer(layer, index) {
  if (map.getSource(layer.id)) return;
  if (layer.type === 'image') { // a colored picture placed on the map, not a vector layer
    const res = await fetch(`data/${layer.id}.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const meta = await res.json();
    map.addSource(layer.id, { type: 'image', url: `data/${layer.id}.png`, coordinates: meta.coordinates });
    const next = LAYERS.slice(index + 1).find((l) => map.getLayer(l.id));
    map.addLayer({ id: layer.id, source: layer.id, type: 'raster', paint: layer.paint }, next && next.id);
    meta.classes.forEach((c) => { // legend rows come from the data file
      const li = document.createElement('li');
      const chip = document.createElement('span');
      chip.className = 'swatch';
      chip.style.background = c.color;
      chip.setAttribute('aria-hidden', 'true');
      li.append(chip, c.name);
      layer.legendEl.append(li);
    });
    const note = document.createElement('li');
    note.className = 'note';
    note.textContent = layer.note;
    layer.legendEl.append(note);
    return;
  }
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
    if (layer.type === 'image') { // legend list, filled in when the layer first loads
      layer.legendEl = document.createElement('ul');
      layer.legendEl.className = 'legend';
      layer.legendEl.hidden = !layer.on;
      set.append(layer.legendEl);
    }
    box.addEventListener('change', async () => {
      status.textContent = '';
      try {
        if (box.checked) await ensureLayer(layer, index);
        map.setLayoutProperty(layer.id, 'visibility', box.checked ? 'visible' : 'none');
        if (layer.legendEl) layer.legendEl.hidden = !box.checked;
      } catch (err) {
        box.checked = false;
        showError(layer, err);
      }
    });
  });
  panel.append(set);
});
// A group of radio buttons (one choice at a time).
function radioGroup(title, name, options, selected, onChange) {
  const set = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = title;
  set.append(legend);
  options.forEach((o) => {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = name;
    radio.checked = o.id === selected;
    radio.addEventListener('change', () => onChange(o.id));
    label.append(radio, o.title);
    set.append(label);
  });
  return set;
}

panel.prepend(radioGroup('Basemap', 'basemap', BASEMAPS, BASEMAPS[0].id, (id) => {
  BASEMAPS.forEach((b) => baseMap.setLayoutProperty(`base-${b.id}`, 'visibility', b.id === id ? 'visible' : 'none'));
  state.basemap = id;
  updateCredits();
}));

// Jump to a site. These bounds are eyeballed from the paths layer; adjust if needed.
const SITES = [
  { title: 'SH-21 (mileposts 102.8-103.8)', bounds: [[-115.245, 44.262], [-115.195, 44.292]] },
  { title: 'Grandjean area', bounds: [[-115.24, 44.14], [-115.09, 44.23]] },
];
const sites = document.createElement('fieldset');
const sitesLegend = document.createElement('legend');
sitesLegend.textContent = 'Go to site';
const siteRow = document.createElement('div');
siteRow.className = 'sites';
SITES.forEach((site) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = site.title;
  button.addEventListener('click', () => map.fitBounds(site.bounds, { padding: 30 }));
  siteRow.append(button);
});
sites.append(sitesLegend, siteRow);
panel.prepend(sites);

// ---- Imagery tiles (SWITCHED OFF) ----
// Planet told the author the original imagery cannot be displayed on the map, so the tile
// swipe below is kept in the code but not used. The static JPEG comparison at the end of
// this file replaces it. Set to true only for private experiments with local tiles.
const SHOW_PLANET_TILES = false;
// tiles/imagery.json is written by scripts/03_imagery.py. If it is missing (for example on a
// public build) this section simply does not appear.
// Two pickers: left image and right image. With both set, a swipe line splits the view.
const swipe = document.getElementById('swipe'); // range input, 0-100
const divider = document.getElementById('divider'); // the draggable line
const rightEl = document.getElementById('map-right');

function setSwipe(percent) {
  rightEl.style.clipPath = `inset(0 0 0 ${percent}%)`; // hide the right map left of the line
  divider.style.left = `${percent}%`;
}
swipe.addEventListener('input', () => setSwipe(Number(swipe.value)));
divider.addEventListener('pointerdown', (e) => divider.setPointerCapture(e.pointerId));
divider.addEventListener('pointermove', (e) => {
  if (!divider.hasPointerCapture(e.pointerId)) return;
  const box = rightEl.getBoundingClientRect();
  const percent = Math.min(100, Math.max(0, ((e.clientX - box.left) / box.width) * 100));
  swipe.value = percent;
  setSwipe(percent);
});

const ready = (m) => new Promise((resolve) => (m.isStyleLoaded() ? resolve() : m.once('idle', resolve)));

function picker(text, options) {
  const label = document.createElement('label');
  label.className = 'pick';
  const select = document.createElement('select');
  options.forEach((o) => select.add(new Option(o.title, o.id)));
  label.append(text, select);
  return { label, select };
}

async function loadImagery() {
  let list;
  try {
    const res = await fetch('tiles/imagery.json');
    if (!res.ok) return;
    list = await res.json();
  } catch (err) {
    return;
  }
  await Promise.all([baseMap, rightMap].map(ready));

  // Every image is added (hidden) to both small maps; the pickers decide which one shows where.
  list.forEach((img) => {
    const source = {
      type: 'raster', tileSize: 256, minzoom: img.minzoom, maxzoom: img.maxzoom, bounds: img.bounds,
      tiles: [`tiles/${img.id}/{z}/{x}/{y}.png`],
    };
    [baseMap, rightMap].forEach((m) => {
      m.addSource(img.id, source);
      m.addLayer({ id: img.id, type: 'raster', source: img.id, layout: { visibility: 'none' } });
    });
  });

  const options = [{ id: '', title: 'None' }, ...list.map((i) => ({ id: i.id, title: i.label }))];
  const left = picker('Left (earlier)', options);
  const right = picker('Right (later)', options);
  const credit = document.createElement('p');
  credit.className = 'credit';
  credit.hidden = true;
  credit.textContent = 'Imagery \u00A9 2026 Planet Labs Inc. Planet Team, 2026, Planet Application Program ' +
    'Interface: In Space for Life on Earth. San Francisco, CA. https://api.planet.com';

  function update() {
    const l = left.select.value;
    const r = right.select.value;
    list.forEach((i) => {
      baseMap.setLayoutProperty(i.id, 'visibility', i.id === l ? 'visible' : 'none');
      rightMap.setLayoutProperty(i.id, 'visibility', i.id === r ? 'visible' : 'none');
    });
    document.getElementById('compare').hidden = !(l && r); // swipe controls only when both are set
    if (l && r) setSwipe(Number(swipe.value));
    else setSwipe(r ? 0 : 100); // a lone right image shows full width
    state.planet = Boolean(l || r);
    credit.hidden = !state.planet;
    updateCredits();
  }
  left.select.addEventListener('change', update);
  right.select.addEventListener('change', update);

  const set = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = 'Planet imagery (local copy only)';
  set.append(legend, left.label, right.label, credit);
  panel.append(set);
}

if (window.innerWidth < 700) document.getElementById('panel').open = false;

map.on('load', () => {
  if (SHOW_PLANET_TILES) loadImagery();
  LAYERS.forEach((layer, index) => {
    if (layer.on) ensureLayer(layer, index).catch((err) => showError(layer, err));
  });
});

// Find visible features near a point (6 px tolerance so thin lines are easy to hit).
function featuresAt(point) {
  const r = 6;
  const ids = LAYERS.filter((l) => l.type !== 'image').map((l) => l.id).filter(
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

// ---- "What this map does and doesn't tell you" (requirement R3) ----
// The text lives in LIMITS.md, so the app and the repository share one copy. Only a small
// part of Markdown is understood: "# title", "## heading", "- bullet", and plain paragraphs.
const limits = document.getElementById('limits');
const limitsBody = document.getElementById('limits-body');

function renderLimits(markdown) {
  limitsBody.replaceChildren();
  let list = null;
  markdown.split('\n').forEach((raw) => {
    const line = raw.trim();
    if (!line) {
      list = null;
    } else if (line.startsWith('# ')) {
      document.getElementById('limits-title').textContent = line.slice(2);
    } else if (line.startsWith('## ')) {
      list = null;
      const h = document.createElement('h3');
      h.textContent = line.slice(3);
      limitsBody.append(h);
    } else if (line.startsWith('- ')) {
      if (!list) {
        list = document.createElement('ul');
        limitsBody.append(list);
      }
      const li = document.createElement('li');
      li.textContent = line.slice(2);
      list.append(li);
    } else {
      list = null;
      const p = document.createElement('p');
      p.textContent = line;
      limitsBody.append(p);
    }
  });
}

// Open on every load. If LIMITS.md cannot be fetched, the short fallback text in index.html shows.
fetch('LIMITS.md')
  .then((res) => (res.ok ? res.text() : Promise.reject(new Error(res.status))))
  .then(renderLimits)
  .catch(() => {})
  .finally(() => limits.showModal());

document.getElementById('about-btn').addEventListener('click', () => limits.showModal());

// ---- Grandjean image comparison: static JPEGs in a popup ----
// scripts/05_grandjean_jpegs.py clips every image to the same frame, so the pictures line up
// pixel for pixel and can simply be stacked. images/grandjean/images.json lists them.
// If that file is missing, the button stays hidden.
const compareBtn = document.getElementById('compare-btn');
const imageryDialog = document.getElementById('imagery');

async function setupGrandjeanCompare() {
  let info;
  try {
    const res = await fetch('images/grandjean/images.json');
    if (!res.ok) return;
    info = await res.json();
  } catch (err) {
    return;
  }
  const stage = document.getElementById('img-stage');
  stage.style.aspectRatio = `${info.width} / ${info.height}`;
  stage.style.maxWidth = `calc(65vh * ${info.width / info.height})`; // keep the whole picture on screen

  const leftPick = document.getElementById('img-left-pick');
  const rightPick = document.getElementById('img-right-pick');
  const leftImg = document.getElementById('img-left');
  const rightImg = document.getElementById('img-right');
  const slider = document.getElementById('img-swipe');
  const divider = document.getElementById('img-divider');
  info.images.forEach((i) => {
    leftPick.add(new Option(i.label, i.file));
    rightPick.add(new Option(i.label, i.file));
  });
  rightPick.selectedIndex = info.images.length - 1; // default: first image vs last image

  function setSwipe(percent) {
    rightImg.style.clipPath = `inset(0 0 0 ${percent}%)`; // hide the right image left of the line
    divider.style.left = `${percent}%`;
  }
  function update() {
    leftImg.src = leftPick.value;
    rightImg.src = rightPick.value;
    leftImg.alt = `Satellite image of the Grandjean area, ${leftPick.selectedOptions[0].text}`;
    rightImg.alt = `Satellite image of the Grandjean area, ${rightPick.selectedOptions[0].text}`;
    setSwipe(Number(slider.value));
  }
  leftPick.addEventListener('change', update);
  rightPick.addEventListener('change', update);
  slider.addEventListener('input', () => setSwipe(Number(slider.value)));
  divider.addEventListener('pointerdown', (e) => divider.setPointerCapture(e.pointerId));
  divider.addEventListener('pointermove', (e) => {
    if (!divider.hasPointerCapture(e.pointerId)) return;
    const box = stage.getBoundingClientRect();
    const percent = Math.min(100, Math.max(0, ((e.clientX - box.left) / box.width) * 100));
    slider.value = percent;
    setSwipe(percent);
  });

  update();
  compareBtn.hidden = false;
  compareBtn.addEventListener('click', () => imageryDialog.showModal());
}
setupGrandjeanCompare();
