import test from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import { createKMZBytes } from './kmzCore.js';

import { GIS_FEATURE, retainGisPoints } from './gisAppearance.js';

const options = () => ({
  inputFilename: 'network.csv',
  filteredData: [
    { site: 'TEST', lat: 16.8, lon: 96.1, az: 65, zero: 0 },
    { site: 'TEST', lat: 16.8, lon: 96.1, az: 90, zero: 0 },
    { site: 'TEST', lat: 16.9, lon: 96.1, az: 90, zero: 0 },
  ],
  mapping: { SiteName: 'site', Latitude: 'lat', Longitude: 'lon', Azimuth: 'az', sitePopupCols: ['site', 'zero'] },
  markerStyles: [{ key: 'default', type: 'ge_icon', color: '#ffffff', scale: 1, exportCentered: true, exportUrl: 'icons/custom.png' }],
  iconAssets: { 'icons/custom.png': btoa('test icon') },
  visibility: { siteLabels: true },
});

const getKml = (result) => strFromU8(unzipSync(result.bytes)['doc.kml']);

test('KMZ exports point placemarks with attributes and icons even when azimuth is supplied', () => {
  const updates = [];
  const result = createKMZBytes({ ...options(), onProgress: (progress) => updates.push(progress.percent) });
  const xml = getKml(result);
  assert.equal(result.filename, 'network.kmz');
  assert.equal(result.sites, 2);
  assert.equal(strFromU8(unzipSync(result.bytes)['icons/custom.png']), 'test icon');
  assert.equal((xml.match(/<tr><td>zero = 0<\/td><\/tr>/g) || []).length, 2);
  assert.match(xml, /<hotSpot x="0.5"/);
  assert.match(xml, /<scale>0.55<\/scale>/);
  assert.deepEqual([...xml.matchAll(/<Point><coordinates>(.*?)<\/coordinates><\/Point>/g)].map((match) => match[1]), ['96.1,16.8', '96.1,16.9']);
  assert.doesNotMatch(xml, /<Polygon>|<name>Sectors<\/name>/);
  assert.equal(updates.at(-1), 100);
  assert.ok(xml.endsWith('</Document></kml>'));
});

test('coordinate-only rows export with generated names and share a style', () => {
  const input = options();
  input.mapping.SiteName = '';
  input.filteredData = Array.from({ length: 1000 }, () => ({ lat: '16,8', lon: 96.1 }));
  const updates = [];
  const result = createKMZBytes({ ...input, onProgress: (progress) => updates.push(progress.percent) });
  const xml = getKml(result);
  assert.equal(result.sites, 1000);
  assert.match(xml, /<Placemark><name>Point 1000<\/name>/);
  assert.match(xml, /<coordinates>96.1,16.8<\/coordinates>/);
  assert.ok(updates.length >= 5);
  assert.ok(updates.every((value, index) => !index || value >= updates[index - 1]));
  assert.equal((xml.match(/<Style id="/g) || []).length, 1);
});

test('missing and out-of-range coordinates are rejected', () => {
  assert.throws(() => createKMZBytes({ ...options(), filteredData: [{ lat: '', lon: 0 }, { lat: 91, lon: 0 }] }), /No valid rows/);
});

test('GIS imports retain point and multi-point coordinates and discard polygons', () => {
  const polygon = { type: 'Polygon', coordinates: [[[10, 10], [12, 12], [10, 10]]] };
  const multiPoint = { type: 'MultiPoint', coordinates: [[96.1, 16.8], [96.2, 16.9]] };
  const rows = [
    { [GIS_FEATURE]: { geometries: [polygon] } },
    { [GIS_FEATURE]: { geometries: [{ type: 'GeometryCollection', geometries: [polygon, multiPoint] }], style: { markerColor: '#ff0000' } } },
  ];
  const points = retainGisPoints(rows);
  assert.deepEqual(points.map((point) => [point.Longitude, point.Latitude]), multiPoint.coordinates);
  assert.ok(points.every((point) => point[GIS_FEATURE].geometries[0].type === 'Point'));
  assert.ok(points.every((point) => point[GIS_FEATURE].style.markerColor === '#ff0000'));
});
