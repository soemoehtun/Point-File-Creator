import { Zip, ZipDeflate, ZipPassThrough, strToU8 } from 'fflate';
import { getKMZNames } from './exportNames.js';
import { compileEarthBalloonBody, buildEarthBalloonStyle, EARTH_EMPTY_SNIPPET } from './earthBalloon.js';
import { siteMarkerKey } from './siteMarkers.js';
import { getMappedPoints } from './points.js';
import { hexToKml, escapeXml } from './geo.js';

export const createKMZBytes = ({
  inputFilename,
  filteredData,
  mapping,
  globalIconScale,
  siteColorMode = 'default',
  visibility = { siteLabels: true },
  markerStyles,
  iconAssets = {},
  onProgress = () => {},
}) => {
  if (!filteredData || !filteredData.length) {
    throw new Error('No data rows available to export.');
  }

  const markerStylesByKey = new Map(markerStyles.map(style => [style.key, style]));
  const sitesList = [];
  for (const { row, name, lat, lon } of getMappedPoints(filteredData, mapping)) {
    const marker = markerStylesByKey.get(siteMarkerKey(row, mapping, siteColorMode)) || markerStyles[0];
    const centered = marker.exportCentered;
    const iconUrl = marker.exportUrl;
    const iconColor = centered ? '#ffffff' : marker.color;
    const iconScale = (globalIconScale || 1) * (marker.scale ?? 1);

    sitesList.push({
      name,
      lat,
      lon,
      iconUrl,
      iconColor,
      centered,
      opacity: marker.type === 'none' ? 0 : (marker.opacity ?? 100),
      scale: iconScale,
      row,
    });
  }

  if (sitesList.length === 0) {
    throw new Error('No valid rows found to export. Please check the latitude and longitude columns.');
  }

  const names = getKMZNames(inputFilename);
  const chunks = [];
  let finished = false;
  const zip = new Zip((error, chunk, final) => {
    if (error) throw error;
    chunks.push(chunk);
    finished = final;
  });
  const document = new ZipDeflate('doc.kml', { level: 1 });
  zip.add(document);
  // Batch KML strings into ~256 KB chunks before UTF-8 encoding & deflate pushes.
  let outBuffer = '';
  const flush = () => {
    if (!outBuffer) return;
    document.push(strToU8(outBuffer));
    outBuffer = '';
  };
  const write = (text) => {
    outBuffer += text;
    if (outBuffer.length >= 262144) flush();
  };
  const total = sitesList.length;
  let completed = 0;
  const progress = () => {
    completed++;
    if (completed % 250 === 0 || completed === total) onProgress({ phase: 'Writing KMZ', percent: Math.round(completed / total * 95) });
  };
  const siteLabels = Boolean(visibility.siteLabels);
  const balloonStyle = buildEarthBalloonStyle();
  const renderSiteBody = compileEarthBalloonBody(mapping.sitePopupCols || []);
  const formatCoord = (value) => Number(value.toFixed(6));
  const siteStyleIds = new Map();
  const siteStyleXml = [];
  const getSiteStyleId = (site) => {
    const iconColor = hexToKml(site.iconColor || '#ffffff', site.opacity ?? 100);
    const scale = site.scale.toFixed(2);
    const key = `${iconColor}|${scale}|${site.iconUrl}|${site.centered ? 1 : 0}`;
    let id = siteStyleIds.get(key);
    if (!id) {
      id = `st_${siteStyleIds.size}`;
      siteStyleIds.set(key, id);
      siteStyleXml.push(`<Style id="${id}"><IconStyle><color>${iconColor}</color><scale>${scale}</scale><Icon><href>${escapeXml(site.iconUrl)}</href></Icon>${site.centered ? '<hotSpot x="0.5" y="0.5" xunits="fraction" yunits="fraction"/>' : ''}</IconStyle><LabelStyle><scale>${siteLabels ? '0.55' : '0'}</scale></LabelStyle>${balloonStyle}</Style>`);
    }
    return id;
  };
  sitesList.forEach(getSiteStyleId);

  write(`<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${escapeXml(names.docName)}</name>`);
  for (const style of siteStyleXml) write(style);
  write(`<Folder><name>Points</name>`);

  sitesList.forEach((site) => {
    const styleId = getSiteStyleId(site);
    write(`<Placemark><name>${escapeXml(site.name)}</name>${EARTH_EMPTY_SNIPPET}<description><![CDATA[${renderSiteBody(site.row)}]]></description><styleUrl>#${styleId}</styleUrl><Point><coordinates>${formatCoord(site.lon)},${formatCoord(site.lat)}</coordinates></Point></Placemark>`);
    progress();
  });
  write(`</Folder></Document></kml>`);
  flush();

  document.push(new Uint8Array(), true);
  for (const [path, base64] of Object.entries(iconAssets)) {
    const asset = new ZipPassThrough(path);
    zip.add(asset);
    asset.push(Uint8Array.from(atob(base64), character => character.charCodeAt(0)), true);
  }
  zip.end();
  if (!finished) throw new Error('KMZ compression did not finish.');
  const bytes = new Uint8Array(chunks.reduce((size, chunk) => size + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  onProgress({ phase: 'Ready', percent: 100 });
  return { bytes, filename: names.filename, sites: sitesList.length };
};
