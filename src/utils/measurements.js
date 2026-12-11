import { FLAT_CIRCLE_ICON_URL, VECTOR_CIRCLE_ICON_URL } from '../constants/icons.js';

const STORAGE_KEY = 'ep-saved-ruler-lines-v1';
export const loadMeasurements = () => {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(data) ? data.filter((item) => typeof item.id === 'string' && typeof item.name === 'string' && Number.isFinite(item.distance) && Array.isArray(item.coordinates) && (item.geometryType === 'Point' ? item.coordinates.length === 1 : item.coordinates.length >= (item.geometryType === 'Polygon' ? 3 : 2)) && item.coordinates.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[1]) <= 90)) : [];
  } catch { return []; }
};
export const persistMeasurements = (items) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* Keep the current session usable if browser storage is unavailable. */ }
};
const escapeXML = (text) => String(text).replace(/[<>&"']/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[char]));
export const measurementKind = item => item.geometryType === 'Point' ? 'placemark' : item.tool === 'circle' || /^Circle \d+$/.test(item.name) ? 'circle' : item.geometryType === 'Polygon' ? 'polygon' : item.tool === 'path' || /^Path \d+$/.test(item.name) ? 'path' : 'ruler';
export const measurementStyle = item => {
  const kind = measurementKind(item);
  const color = /^#[0-9a-f]{6}$/i.test(item.color || '') ? item.color : kind === 'circle' ? '#ffff00' : kind === 'placemark' ? '#ffd500' : '#ffd54f';
  const defaultWidth = kind === 'circle' ? 1.5 : kind === 'placemark' ? 7 : 3;
  const width = Number.isFinite(item.width) ? Math.max(1, Math.min(20, item.width)) : defaultWidth;
  return { kind, color, width };
};
export const measurementIcon = item => {
  const { color, width } = measurementStyle(item);
  return item.icon || { type: 'vector', url: FLAT_CIRCLE_ICON_URL, name: 'Circle', color, scale: width / 7, opacity: 100 };
};
const kmlColor = (hex, alpha = 'ff') => alpha + hex.slice(5, 7) + hex.slice(3, 5) + hex.slice(1, 3);
const kmlAlpha = (percent) => Math.round(Math.max(0, Math.min(100, percent)) * 255 / 100).toString(16).padStart(2, '0');
export const measurementKML = (item) => {
  const polygon = item.geometryType === 'Polygon';
  const { kind, color, width } = measurementStyle(item);
  const circle = kind === 'circle';
  const coordinates = polygon ? [...item.coordinates, item.coordinates[0]] : item.coordinates;
  const altitudeMode = ['relativeToGround', 'absolute'].includes(item.altitudeMode) ? item.altitudeMode : 'clampToGround';
  const altitude = altitudeMode === 'clampToGround' ? 0 : Number(item.altitude) || 0;
  const coordinateText = coordinates.map(([lng, lat]) => `${lng},${lat},${altitude}`).join(' ');
  const icon = measurementIcon(item);
  const iconAlpha = Math.round((icon.opacity ?? 100) * 255 / 100).toString(16).padStart(2, '0');
  const iconHref = icon.url === FLAT_CIRCLE_ICON_URL ? VECTOR_CIRCLE_ICON_URL : icon.url;
  const iconStyle = kind === 'placemark' ? `<IconStyle><color>${kmlColor(icon.color, iconAlpha)}</color><scale>${icon.type === 'none' ? 0 : icon.scale ?? 1}</scale>${iconHref ? `<Icon><href>${escapeXML(iconHref)}</href></Icon>` : ''}${icon.type === 'vector' ? '<hotSpot x="0.5" y="0.5" xunits="fraction" yunits="fraction"/>' : ''}</IconStyle>` : '';
  const geometry = item.geometryType === 'Point' ? `<Point><coordinates>${coordinateText}</coordinates></Point>` : polygon
    ? `<Polygon><tessellate>1</tessellate><altitudeMode>${altitudeMode}</altitudeMode><outerBoundaryIs><LinearRing><coordinates>${coordinateText}</coordinates></LinearRing></outerBoundaryIs></Polygon>`
    : `<LineString><tessellate>1</tessellate><altitudeMode>${altitudeMode}</altitudeMode><coordinates>${coordinateText}</coordinates></LineString>`;
  const fillOpacity = item.fillOpacity ?? (circle ? 0 : 18);
  const fillColor = /^#[0-9a-f]{6}$/i.test(item.fillColor || '') ? item.fillColor : color;
  const summary = `${polygon ? 'Perimeter: ' : 'Distance: '}${(item.distance / 1000).toFixed(3)} km${polygon ? `; Area: ${Number(item.area || 0).toFixed(1)} m²` : item.bearing != null ? `; Azimuth: ${item.bearing.toFixed(2)}°` : ''}`;
  const attachments = (item.attachments || []).filter(a => /^https?:\/\//i.test(a.url) || (a.type === 'image' && /^data:image\/(png|jpeg|gif|webp);base64,/i.test(a.url))).map(a => a.type === 'image' ? `<img src="${escapeXML(a.url)}" alt="${escapeXML(a.name || 'Image')}" />` : `<a href="${escapeXML(a.url)}">${escapeXML(a.url)}</a>`);
  const description = [escapeXML(item.description || '').replace(/\n/g, '<br/>'), ...attachments, escapeXML(summary)].filter(Boolean).join('<br/>');
  const view = item.view;
  const lookAt = view && [view.longitude, view.latitude, view.zoom, view.bearing, view.pitch].every(Number.isFinite) ? `<LookAt><longitude>${view.longitude}</longitude><latitude>${view.latitude}</latitude><heading>${view.bearing}</heading><tilt>${view.pitch}</tilt><range>${40075016.7 / 2 ** view.zoom}</range></LookAt>` : '';
  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${escapeXML(item.name)}</name><Placemark><name>${escapeXML(item.name)}</name><description>${escapeXML(description)}</description>${lookAt}<Style>${iconStyle}<LineStyle><color>${kmlColor(color, kmlAlpha(item.lineOpacity ?? 100))}</color><width>${width}</width></LineStyle><PolyStyle><color>${kmlColor(fillColor, kmlAlpha(fillOpacity))}</color><fill>${fillOpacity > 0 ? 1 : 0}</fill><outline>1</outline></PolyStyle></Style>${geometry}</Placemark></Document></kml>`;
};
export const downloadMeasurement = (item) => {
  const url = URL.createObjectURL(new Blob([measurementKML(item)], { type: 'application/vnd.google-earth.kml+xml' }));
  const link = document.createElement('a'); link.href = url; link.download = `${item.name.replace(/[\\/:*?"<>|]/g, '_')}.kml`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const EARTH_RADIUS = 6371008.8;
const radians = (degrees) => degrees * Math.PI / 180;
export const measurementCircle = (points, segments = 96) => {
  if (points.length < 2) return [];
  const radius = measurePoints(points.slice(0, 2)).distance;
  const [lng, lat] = points[0].map(radians);
  const angular = radius / EARTH_RADIUS;
  return Array.from({ length: segments }, (_, i) => {
    const theta = i * 2 * Math.PI / segments;
    const phi = Math.asin(Math.sin(lat) * Math.cos(angular) + Math.cos(lat) * Math.sin(angular) * Math.cos(theta));
    const lambda = lng + Math.atan2(Math.sin(theta) * Math.sin(angular) * Math.cos(lat), Math.cos(angular) - Math.sin(lat) * Math.sin(phi));
    return [((lambda * 180 / Math.PI + 540) % 360) - 180, phi * 180 / Math.PI];
  });
};
export const circleMetrics = (radius) => ({ area: 4 * Math.PI * EARTH_RADIUS ** 2 * Math.sin(radius / (2 * EARTH_RADIUS)) ** 2, circumference: 2 * Math.PI * EARTH_RADIUS * Math.sin(radius / EARTH_RADIUS) });
const longitudeDelta = (degrees) => radians(((degrees + 540) % 360) - 180);
export const measurePoints = (points, polygon = false) => {
  let distance = 0;
  const pairs = points.length - 1 + (polygon && points.length > 2 ? 1 : 0);
  for (let i = 0; i < pairs; i++) {
    const a = points[i]; const b = points[(i + 1) % points.length];
    const lat1 = radians(a[1]); const lat2 = radians(b[1]); const delta = longitudeDelta(b[0] - a[0]);
    const h = Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(delta / 2) ** 2;
    distance += 2 * EARTH_RADIUS * Math.asin(Math.sqrt(Math.min(1, h)));
  }
  let bearing = null;
  if (!polygon && points.length === 2) {
    const lat1 = radians(points[0][1]); const lat2 = radians(points[1][1]); const delta = longitudeDelta(points[1][0] - points[0][0]);
    if (distance > .001) bearing = (Math.atan2(Math.sin(delta) * Math.cos(lat2), Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(delta)) * 180 / Math.PI + 360) % 360;
  }
  let area = 0;
  if (polygon && points.length > 2) {
    for (let i = 0; i < points.length; i++) {
      const a = points[i]; const b = points[(i + 1) % points.length];
      area += longitudeDelta(b[0] - a[0]) * (Math.sin(radians(a[1])) + Math.sin(radians(b[1])));
    }
    area = Math.abs(area) * EARTH_RADIUS ** 2 / 2;
    area = Math.min(area, 4 * Math.PI * EARTH_RADIUS ** 2 - area);
  }
  const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return { distance, bearing, direction: bearing == null ? '' : directions[Math.round(bearing / 22.5) % 16], area };
};
export const measurementFeatures = (coordinates, polygon = false, properties = {}) => {
  const features = [];
  if (coordinates.length < 2) return features;
  const ring = polygon && coordinates.length >= 3 ? [...coordinates, coordinates[0]] : coordinates;
  features.push({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates: ring } });
  if (polygon && coordinates.length >= 3) features.push({ type: 'Feature', properties, geometry: { type: 'Polygon', coordinates: [ring] } });
  return features;
};
