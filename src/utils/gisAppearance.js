// Keep imported geometry/style separate from the user-visible attribute columns.
export const GIS_FEATURE = Symbol('original GIS feature');
const children = (node, name) => Array.from(node?.children || []).filter((child) => child.localName === name);
const child = (node, name) => children(node, name)[0];
const value = (node, name) => child(node, name)?.textContent.trim();
const number = (str, fallback) => str != null && str !== '' && Number.isFinite(Number(str)) ? Number(str) : fallback;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export const kmlColor = (raw, fallback = '#0ea5e9', opacity = 1) => {
  const hex = String(raw || '').trim();
  if (!/^[0-9a-f]{8}$/i.test(hex)) return { color: fallback, opacity };
  return { color: `#${hex.slice(6,8)}${hex.slice(4,6)}${hex.slice(2,4)}`, opacity: parseInt(hex.slice(0,2), 16) / 255 };
};

const coords = (node) => String(value(node, 'coordinates') || '').split(/\s+/).flatMap((tuple) => {
  const parts = tuple.split(',');
  if (parts.length < 2 || !parts[0] || !parts[1]) return [];
  const lon = Number(parts[0]), lat = Number(parts[1]);
  return Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lon) <= 180 && Math.abs(lat) <= 90 ? [[lon, lat]] : [];
});
const ring = (node) => {
  const points = coords(child(node, 'LinearRing'));
  if (points.length < 3) return null;
  const first = points[0], last = points[points.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) points.push(first);
  return points.length >= 4 ? points : null;
};

const geometries = (node) => {
  if (!node) return [];
  if (node.localName === 'Point') { const points = coords(node); return points.length ? [{ type: 'Point', coordinates: points[0] }] : []; }
  if (node.localName === 'LineString') { const points = coords(node); return points.length >= 2 ? [{ type: 'LineString', coordinates: points }] : []; }
  if (node.localName === 'Polygon') {
    const outer = ring(child(node, 'outerBoundaryIs'));
    return outer ? [{ type: 'Polygon', coordinates: [outer, ...children(node, 'innerBoundaryIs').map(ring).filter(Boolean)] }] : [];
  }
  return Array.from(node.children || []).flatMap((item) => ['Point','LineString','Polygon','MultiGeometry'].includes(item.localName) ? geometries(item) : []);
};

const decodeStyle = (style) => {
  if (!style) return {};
  const line = child(style, 'LineStyle'), poly = child(style, 'PolyStyle'), icon = child(style, 'IconStyle'), label = child(style, 'LabelStyle');
  const out = {};
  if (line) { const color = kmlColor(value(line, 'color'), '#ffffff'); Object.assign(out, { lineColor: color.color, lineOpacity: color.opacity, lineWidth: clamp(number(value(line, 'width'), 1), 0, 30) }); }
  if (poly) { const color = kmlColor(value(poly, 'color'), '#0ea5e9', .55); Object.assign(out, { fillColor: color.color, fillOpacity: value(poly, 'fill') === '0' ? 0 : color.opacity, outline: value(poly, 'outline') !== '0' }); }
  if (icon) { const color = kmlColor(value(icon, 'color'), '#ffffff'); Object.assign(out, { markerColor: color.color, markerOpacity: color.opacity, markerScale: clamp(number(value(icon, 'scale'), 1), 0, 8), markerHref: value(child(icon, 'Icon'), 'href') || '' }); }
  if (label) { const color = kmlColor(value(label, 'color'), '#ffffff'); Object.assign(out, { labelColor: color.color, labelOpacity: color.opacity, labelScale: clamp(number(value(label, 'scale'), 1), 0, 8) }); }
  return out;
};

export const buildKmlStyles = (doc) => {
  const styles = new Map();
  for (const style of doc.getElementsByTagNameNS('*', 'Style')) if (style.getAttribute('id')) styles.set(style.getAttribute('id'), decodeStyle(style));
  for (const map of doc.getElementsByTagNameNS('*', 'StyleMap')) {
    const pair = children(map, 'Pair').find((p) => value(p, 'key') === 'normal') || child(map, 'Pair');
    const ref = value(pair, 'styleUrl');
    const resolved = ref?.startsWith('#') ? styles.get(ref.slice(1)) : undefined;
    if (map.getAttribute('id')) styles.set(map.getAttribute('id'), { ...resolved, ...decodeStyle(child(pair, 'Style')) });
  }
  return styles;
};

export const readKmlAppearance = (placemark, name, styles, assets = new Map()) => {
  const ref = value(placemark, 'styleUrl');
  const style = { ...(ref?.startsWith('#') ? styles.get(ref.slice(1)) : {}), ...decodeStyle(child(placemark, 'Style')) };
  if (style.markerHref) {
    const href = style.markerHref.replace(/^\.\//, '');
    const embedded = assets.get(href);
    // Do not request arbitrary external URLs embedded in imported documents.
    const trustedGoogle = /^https?:\/\/(?:www\.google\.com|maps\.google\.com)\/mapfiles\//i.test(href) ? href.replace(/^http:/i, 'https:') : '';
    style.markerImage = embedded || trustedGoogle || '';
  }
  return { name, geometries: geometries(placemark), style, visible: value(placemark, 'visibility') !== '0' };
};

export const vectorAppearance = (feature, name) => {
  const props = feature.properties || {};
  const color = (v, fallback) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : fallback;
  return { name, geometries: feature.geometry ? [feature.geometry] : [], visible: true, style: {
    fillColor: color(props.fill, '#0ea5e9'), fillOpacity: clamp(number(props['fill-opacity'], .55), 0, 1),
    lineColor: color(props.stroke, '#ffffff'), lineOpacity: clamp(number(props['stroke-opacity'], 1), 0, 1),
    lineWidth: clamp(number(props['stroke-width'], 1), 0, 30), markerColor: color(props['marker-color'], '#ffffff'),
  } };
};

function* pointGeometries(geometry) {
  if (geometry.type === 'Point') yield geometry;
  if (geometry.type === 'MultiPoint') {
    for (const coordinates of geometry.coordinates) yield { type: 'Point', coordinates };
  }
  if (geometry.type === 'GeometryCollection') {
    for (const member of geometry.geometries) yield* pointGeometries(member);
  }
}

export const retainGisPoints = (rows) => {
  const points = [];
  for (const row of rows) {
    const original = row[GIS_FEATURE];
    for (const geometry of original?.geometries || []) {
      for (const point of pointGeometries(geometry)) {
        const [lon, lat] = point.coordinates;
        if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon) > 180 || Math.abs(lat) > 90) continue;
        points.push({
          ...row,
          Longitude: lon,
          Latitude: lat,
          [GIS_FEATURE]: { ...original, geometries: [point] },
        });
      }
    }
  }
  return points;
};

export const originalFeatureCollection = (rows) => {
  const features = [];
  rows.forEach((row, rowIndex) => {
    const original = row[GIS_FEATURE];
    // Import preview intentionally displays all loaded features, including KML
    // placemarks saved unchecked in Google Earth's Places panel.
    if (!original) return;
    const style = { fillColor: '#0ea5e9', fillOpacity: .55, lineColor: '#ffffff', lineOpacity: 1, lineWidth: 1,
      outline: true, markerColor: '#ffffff', markerOpacity: 1, markerScale: 1, labelColor: '#ffffff', labelOpacity: 1, labelScale: 1, ...original.style };
    const append = (geometry) => {
      if (!geometry) return;
      if (geometry.type === 'GeometryCollection') { geometry.geometries.forEach(append); return; }
      const point = geometry.type === 'Point' || geometry.type === 'MultiPoint';
      const polygon = geometry.type === 'Polygon' || geometry.type === 'MultiPolygon';
      const label = (point || original.style?.labelScale !== undefined) && style.labelScale > 0 ? original.name : '';
      features.push({ type: 'Feature', geometry, properties: { ...style, name: original.name, rowIndex, kind: point ? 'Site' : polygon ? 'Sector' : 'Feature', label, lineOpacity: polygon && !style.outline ? 0 : style.lineOpacity } });
    };
    original.geometries.forEach(append);
  });
  return { type: 'FeatureCollection', features };
};

// At a country-wide zoom a real polygon may occupy less than one screen pixel.
// Represent the original feature with a small overview dot until the user zooms in.
export const originalOverviewCollection = (collection, includePoints = false) => {
  const features = [];
  const firstCoordinate = (coordinates) => {
    if (!Array.isArray(coordinates)) return null;
    if (Number.isFinite(coordinates[0]) && Number.isFinite(coordinates[1])) return coordinates.slice(0, 2);
    for (const item of coordinates) { const point = firstCoordinate(item); if (point) return point; }
    return null;
  };
  for (const feature of collection.features) {
    const p = feature.properties;
    const geometry = feature.geometry;
    const isPoint = geometry.type === 'Point' || geometry.type === 'MultiPoint';
    // Small imports already render exact point markers. A large overview also
    // needs lightweight point markers until detailed geometry is requested.
    if (isPoint ? !includePoints || p.markerOpacity <= 0 || p.markerScale <= 0 : !p.fillOpacity && !p.lineOpacity) continue;
    const points = geometry.type === 'MultiPoint' ? geometry.coordinates : [firstCoordinate(geometry.coordinates)];
    for (const point of points) {
      if (!point) continue;
      features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: point }, properties: {
        rowIndex: p.rowIndex, name: p.name, kind: p.kind, color: isPoint ? p.markerColor : p.fillOpacity > 0 ? p.fillColor : p.lineColor,
      } });
    }
  }
  return { type: 'FeatureCollection', features };
};

const extendBounds = (bounds, coordinates) => {
  if (!Array.isArray(coordinates)) return;
  if (Number.isFinite(coordinates[0]) && Number.isFinite(coordinates[1])) {
    const [x, y] = coordinates;
    bounds[0] = Math.min(bounds[0], x); bounds[1] = Math.min(bounds[1], y);
    bounds[2] = Math.max(bounds[2], x); bounds[3] = Math.max(bounds[3], y);
  } else for (const item of coordinates) extendBounds(bounds, item);
};

// Index geometry bounds once. The full rows and geometries remain in memory;
// only the currently useful features are sent to the MapLibre detail source.
export const prepareOriginalRenderData = (rows, threshold = 5000) => {
  const collection = originalFeatureCollection(rows);
  const large = collection.features.length > threshold;
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  const entries = collection.features.map((feature) => {
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    extendBounds(box, feature.geometry.coordinates);
    if (box[0] !== Infinity) {
      bounds[0] = Math.min(bounds[0], box[0]); bounds[1] = Math.min(bounds[1], box[1]);
      bounds[2] = Math.max(bounds[2], box[2]); bounds[3] = Math.max(bounds[3], box[3]);
    }
    return { feature, box };
  });
  return { collection, large, entries, bounds: bounds[0] === Infinity ? null : bounds, overview: originalOverviewCollection(collection, large) };
};

export const visibleOriginalFeatures = (entries, view, padding = .25) => {
  let [west, south, east, north] = view;
  if (east < west) east += 360;
  const dx = (east - west) * padding, dy = (north - south) * padding;
  west -= dx; east += dx; south -= dy; north += dy;
  const visible = [];
  for (const { feature, box } of entries) {
    const [x1, y1, x2, y2] = box;
    if (y2 < south || y1 > north || x1 === Infinity) continue;
    // Include features across the antimeridian without changing their geometry.
    if (east - west >= 360 || (x2 >= west && x1 <= east) ||
      (x2 + 360 >= west && x1 + 360 <= east) || (x2 - 360 >= west && x1 - 360 <= east)) visible.push(feature);
  }
  return visible;
};
