import JSZip from 'jszip';
import { GIS_FEATURE, vectorAppearance } from './gisAppearance.js';

const GDAL_PATH = 'https://cdn.jsdelivr.net/npm/gdal3.js@2.8.1/dist/package';
const GDAL_SCRIPT_INTEGRITY = 'sha384-yW4c2Jx7lsREjJg58+ZI5U6gAso2bRAPw3LdzPWm7z8+rMJ24R7AS+EFyXDPxgYM';
let gdalPromise;

// Load the GIS engine only when a vector file is opened. All conversions happen locally.
const loadGdal = () => {
  if (!gdalPromise) {
    gdalPromise = new Promise((resolve, reject) => {
      const initialize = () => Promise.resolve().then(() => window.initGdalJs({ path: GDAL_PATH, useWorker: false })).then(resolve, reject);
      if (typeof window.initGdalJs === 'function') return initialize();
      const script = document.createElement('script');
      script.src = `${GDAL_PATH}/gdal3.js`;
      script.integrity = GDAL_SCRIPT_INTEGRITY;
      script.crossOrigin = 'anonymous';
      script.onload = initialize;
      script.onerror = () => { script.remove(); reject(new Error('Could not load the GIS engine. Check your internet connection.')); };
      document.head.appendChild(script);
    }).catch((error) => { gdalPromise = null; throw error; });
  }
  return gdalPromise;
};

const splitName = (name) => {
  const dot = name.lastIndexOf('.');
  return { stem: name.slice(0, dot).toLowerCase(), ext: name.slice(dot + 1).toLowerCase() };
};
const companions = new Set(['shp', 'shx', 'dbf', 'prj', 'cpg', 'tab', 'map', 'dat', 'id', 'ind']);

export const collectVectorDatasets = async (files) => {
  const entries = [];
  for (const file of files) {
    if (/\.zip$/i.test(file.name)) {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      for (const entry of Object.values(zip.files)) {
        if (entry.dir || entry.name.startsWith('__MACOSX/') || !companions.has(splitName(entry.name).ext)) continue;
        entries.push({ name: entry.name, bytes: () => entry.async('uint8array') });
      }
    } else if (companions.has(splitName(file.name).ext)) {
      entries.push({ name: file.name, bytes: () => file.arrayBuffer() });
    }
  }
  const groups = new Map();
  for (const entry of entries) {
    const { stem, ext } = splitName(entry.name);
    if (!groups.has(stem)) groups.set(stem, new Map());
    groups.get(stem).set(ext, entry);
  }
  const datasets = [];
  for (const [stem, group] of groups) {
    const kind = group.has('shp') ? 'shp' : group.has('tab') ? 'tab' : null;
    if (!kind) continue;
    const required = kind === 'shp' ? ['shp', 'shx', 'dbf'] : ['tab', 'dat', 'map', 'id'];
    const missing = required.filter((ext) => !group.has(ext));
    if (missing.length) throw new Error(`${stem}: missing ${missing.map((ext) => `.${ext}`).join(', ')}. Select all companion files together or upload a ZIP.`);
    datasets.push({ stem, kind, group });
  }
  if (!datasets.length) throw new Error('No Shapefile (.shp) or MapInfo (.tab) dataset found.');
  return datasets;
};

const firstCoordinate = (geometry) => {
  if (!geometry) return null;
  if (geometry.type === 'GeometryCollection') return geometry.geometries?.map(firstCoordinate).find(Boolean) || null;
  let coords = geometry.coordinates;
  while (Array.isArray(coords) && Array.isArray(coords[0])) coords = coords[0];
  return Array.isArray(coords) && coords.length >= 2 ? coords : null;
};
const validCoordinates = (lon, lat) => Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lon) <= 180 && Math.abs(lat) <= 90;
const normalize = (key) => key.toLowerCase().replace(/[^a-z0-9]/g, '');

export const geoJsonRows = (geojson, prefix = 'GIS') => (geojson.features || []).flatMap((feature, index) => {
  const props = Object.fromEntries(Object.entries(feature.properties || {}).filter(([key]) => !['__proto__', 'constructor', 'prototype'].includes(key)));
  const get = (...names) => Object.entries(props).find(([key, value]) => names.includes(normalize(key)) && value != null && String(value).trim() !== '')?.[1];
  const coord = firstCoordinate(feature.geometry);
  const latitude = get('latitude', 'lat');
  const longitude = get('longitude', 'lon', 'lng');
  const hasCoordinates = latitude !== undefined && longitude !== undefined && validCoordinates(Number(longitude), Number(latitude));
  const [lon, lat] = hasCoordinates ? [Number(longitude), Number(latitude)] : coord || [];
  const valid = validCoordinates(lon, lat);
  const site = get('sitename', 'siteid', 'site', 'enodeb', 'bts', 'name') ?? `${prefix}-${index + 1}`;
  const cell = get('cellname', 'cellid', 'sectorname', 'sectorid', 'cell', 'sector') ?? site;
  const { SiteName, CellName, Latitude, Longitude, ...other } = props;
  return [{ [GIS_FEATURE]: vectorAppearance(feature, String(cell)), SiteName: String(site), CellName: String(cell), Latitude: valid ? lat : '', Longitude: valid ? lon : '', ...other,
    ...(Latitude !== undefined && !hasCoordinates ? { 'Source Latitude': Latitude } : {}),
    ...(Longitude !== undefined && !hasCoordinates ? { 'Source Longitude': Longitude } : {}) }];
});

export const importVectorFiles = async (files) => {
  const datasets = await collectVectorDatasets(files);
  const gdal = await loadGdal();
  const rows = [];
  for (const [index, { kind, group }] of datasets.entries()) {
    const basename = group.get(kind).name.split('/').pop().replace(/\.[^.]+$/, '');
    const ordered = [kind, ...[...group.keys()].filter((ext) => ext !== kind)];
    const input = await Promise.all(ordered.map(async (ext) => new File([await group.get(ext).bytes()], group.get(ext).name.split('/').pop())));
    const opened = await gdal.open(input);
    const dataset = opened.datasets?.find((item) => item.info?.isRaster !== true);
    if (!dataset) throw new Error(`Unable to open ${basename}.${kind}: ${opened.errors?.join('; ') || 'invalid dataset'}`);
    const options = ['-f', 'GeoJSON', '-t_srs', 'EPSG:4326'];
    // A shapefile without a PRJ is interpreted as WGS84 only; projected values are rejected below.
    if (kind === 'shp' && !group.has('prj')) options.push('-s_srs', 'EPSG:4326');
    const result = await gdal.ogr2ogr(dataset, options, `import-${Date.now()}-${index}`);
    const json = JSON.parse(new TextDecoder().decode(await gdal.getFileBytes(result)));
    rows.push(...geoJsonRows(json, basename));
  }
  if (!rows.length) throw new Error('No valid site coordinates found in the GIS dataset.');
  return rows;
};
