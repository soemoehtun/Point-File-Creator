import { measurePoints, measurementFeatures, measurementCircle, circleMetrics, measurementStyle } from '../../utils/measurements';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Marker } from 'maplibre-gl';
import { MarkerIconPreview } from '../MarkerIconPreview';
import { IconPicker } from '../Modal/IconPicker';
import { GeometryProperties } from '../Modal/GeometryProperties';
import { VECTOR_CIRCLE_ICON_URL, FLAT_CIRCLE_ICON_URL } from '../../constants/icons';
import { useDraggableWindow } from '../Modal/useDraggableWindow';

const empty = { type: 'FeatureCollection', features: [] };
const SavedPlacemarkMarker = ({ map, item }) => {
  const [element] = useState(() => document.createElement('div'));
  const { icon } = item;
  const centered = icon.type === 'vector' || icon.url === VECTOR_CIRCLE_ICON_URL || icon.url === FLAT_CIRCLE_ICON_URL;
  useEffect(() => {
    element.style.pointerEvents = 'none';
    const marker = new Marker({ element, anchor: centered ? 'center' : 'bottom' }).setLngLat(item.coordinates[0]).addTo(map);
    return () => marker.remove();
  }, [map, element, centered, item.coordinates]);
  return createPortal(<MarkerIconPreview url={icon.url} color={icon.color} opacity={icon.opacity} size={Math.max(3, 32 * (icon.scale ?? 1))} label={item.name} />, element);
};
export const MapTools = ({ map, mode, onModeChange, savedMeasurements = [], measurementFocus, onSave }) => {
  const origin = useRef(null);
  const panelRef = useRef(null);
  const dragHandle = useDraggableWindow(panelRef);
  const [box, setBox] = useState(null);
  const [points, setPoints] = useState([]);
  const [placemarkDraft, setPlacemarkDraft] = useState(null);
  const [geometryDraft, setGeometryDraft] = useState(null);
  const [circleHover, setCircleHover] = useState(null);
  const [unit, setUnit] = useState('km');
  const [areaUnit, setAreaUnit] = useState('km2');
  const shape = mode === 'polygon' ? 'polygon' : 'line';
  const [angleUnit, setAngleUnit] = useState('degrees');
  const isPlacemark = mode === 'placemark';
  const isCircle = mode === 'circle';
  const circlePoints = React.useMemo(() => isCircle && points.length === 1 && circleHover ? [points[0], circleHover] : points, [isCircle, points, circleHover]);
  const isRuler = mode === 'ruler' || mode === 'polygon' || mode === 'path';
  const isDrawing = isRuler || isPlacemark || isCircle;
  const toolTitle = { box: 'Box Zoom', ruler: 'Point to Point', polygon: 'Add Polygon', path: 'Add Path', placemark: 'Add Placemark', circle: 'Add Circle' }[mode];
  useEffect(() => {
    setPoints([]);
    setCircleHover(null);
    setPlacemarkDraft(null);
    setGeometryDraft(null);
  }, [mode]);
  useEffect(() => {
    const escape = (event) => { if (event.key === 'Escape') onModeChange(null); };
    if (mode) window.addEventListener('keydown', escape);
    origin.current = null; setBox(null);
    return () => window.removeEventListener('keydown', escape);
  }, [mode, onModeChange]);
  useEffect(() => {
    if (!map) return;
    map.addSource('ruler-path', { type: 'geojson', data: empty });
    map.addLayer({ id: 'ruler-fill', type: 'fill', source: 'ruler-path', filter: ['==', '$type', 'Polygon'], paint: { 'fill-color': ['coalesce', ['get', 'fillColor'], ['get', 'color'], '#ffd54f'], 'fill-opacity': ['coalesce', ['get', 'fillOpacity'], ['case', ['==', ['get', 'circle'], true], 0, .18]] } });
    map.addLayer({ id: 'ruler-line', type: 'line', source: 'ruler-path', filter: ['==', '$type', 'LineString'], paint: { 'line-color': ['coalesce', ['get', 'color'], ['case', ['==', ['get', 'circle'], true], '#ffff00', '#ffd54f']], 'line-width': ['coalesce', ['get', 'width'], ['case', ['==', ['get', 'circle'], true], 1.5, 3]], 'line-opacity': ['coalesce', ['get', 'lineOpacity'], 1] } });
    map.addLayer({ id: 'ruler-points', type: 'circle', source: 'ruler-path', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': ['coalesce', ['get', 'width'], ['case', ['==', ['get', 'placemark'], true], 7, 5]], 'circle-color': ['coalesce', ['get', 'color'], ['case', ['==', ['get', 'placemark'], true], '#ffd500', '#fff']], 'circle-stroke-color': '#b98500', 'circle-stroke-width': 2 } });
    return () => {
      if (map.getLayer('ruler-points')) map.removeLayer('ruler-points');
      if (map.getLayer('ruler-line')) map.removeLayer('ruler-line');
      if (map.getLayer('ruler-fill')) map.removeLayer('ruler-fill');
      if (map.getSource('ruler-path')) map.removeSource('ruler-path');
    };
  }, [map]);
  useEffect(() => {
    if (!map) return;
    const features = isDrawing && !isCircle ? points.map((coordinates) => ({ type: 'Feature', properties: { placemark: isPlacemark }, geometry: { type: 'Point', coordinates } })) : [];
    if (isRuler) features.push(...measurementFeatures(points, shape === 'polygon'));
    if (isCircle && circlePoints.length === 2) {
      features.push(...measurementFeatures(measurementCircle(circlePoints, 192), true, { circle: true }));
      features.push({ type: 'Feature', properties: { circle: true }, geometry: { type: 'LineString', coordinates: circlePoints } });
    }
    // Render the focused feature last so overlapping saved geometries cannot
    // obscure its newly applied style.
    const ordered = [...savedMeasurements].sort((a, b) => Number(a.id === measurementFocus?.id) - Number(b.id === measurementFocus?.id));
    for (const item of ordered) {
      if (item.visible !== false) {
        const { kind, color, width } = measurementStyle(item);
        const properties = { name: item.name, color, width, circle: kind === 'circle', fillColor: item.fillColor || color, fillOpacity: (item.fillOpacity ?? (kind === 'circle' ? 0 : 18)) / 100, lineOpacity: (item.lineOpacity ?? 100) / 100 };
        if (item.geometryType === 'Point') { if (!item.icon) features.push({ type: 'Feature', properties: { ...properties, placemark: true }, geometry: { type: 'Point', coordinates: item.coordinates[0] } }); }
        else features.push(...measurementFeatures(item.coordinates, item.geometryType === 'Polygon', properties));
      }
    }
    map.getSource('ruler-path')?.setData({ type: 'FeatureCollection', features });
    map.triggerRepaint();
  }, [map, points, circlePoints, isDrawing, isRuler, isPlacemark, isCircle, savedMeasurements, measurementFocus?.id, shape]);
  useEffect(() => {
    if (!map || !measurementFocus) return;
    if (measurementFocus.view) { const v = measurementFocus.view; map.easeTo({ center: [v.longitude, v.latitude], zoom: v.zoom, bearing: v.bearing, pitch: v.pitch, duration: 400 }); return; }
    const coordinates = measurementFocus.coordinates;
    if (measurementFocus.geometryType === 'Point') { map.easeTo({ center: coordinates[0], zoom: 18, duration: 400 }); return; }
    const lngs = coordinates.map((p) => p[0]); const lats = coordinates.map((p) => p[1]);
    map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 50, maxZoom: 18, duration: 400 });
  }, [map, measurementFocus]);
  const savedMarkers = map && savedMeasurements.filter(item => item.visible !== false && item.geometryType === 'Point' && item.icon?.type !== 'none' && item.icon?.url).map(item => <SavedPlacemarkMarker key={item.id} map={map} item={item} />);
  if (!map || !mode) return <>{savedMarkers}</>;
  const point = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: Math.max(0, Math.min(rect.width, event.clientX - rect.left)), y: Math.max(0, Math.min(rect.height, event.clientY - rect.top)) };
  };
  const rectangle = (a, b) => ({ left: Math.min(a.x, b.x), top: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) });
  const { distance, bearing, direction, area } = measurePoints(isCircle ? circlePoints : points, shape === 'polygon');
  const value = distance / ({ m: 1, km: 1000, mi: 1609.344, ft: .3048 }[unit]);
  const circle = isCircle ? circleMetrics(distance) : null;
  const unitLabel = { m: 'Meters', km: 'Kilometers', mi: 'Miles', ft: 'Feet' }[unit];
  const openPlacemarkPicker = () => {
    if (!points.length) return;
    let number = 1;
    while (savedMeasurements.some(item => item.name === `Placemark ${number}`)) number++;
    setPlacemarkDraft({ name: `Placemark ${number}`, coordinates: points.map(p => [...p]) });
  };
  const openGeometryProperties = (geometry) => {
    const prefix = { circle: 'Circle', polygon: 'Polygon', path: 'Path', ruler: 'Ruler Line' }[mode];
    let number = 1;
    while (savedMeasurements.some(item => item.name === `${prefix} ${number}`)) number++;
    setGeometryDraft({ ...geometry, tool: mode, name: `${prefix} ${number}` });
  };
  return <>
    {savedMarkers}
    {geometryDraft && <GeometryProperties item={geometryDraft} isNew onClose={() => setGeometryDraft(null)} onSave={changes => {
      onSave({ ...geometryDraft, ...changes }); setGeometryDraft(null); setPoints([]); setCircleHover(null); onModeChange(null);
    }} />}
    {isPlacemark && placemarkDraft && <IconPicker isOpen featureName={placemarkDraft.name} currentIcon={{ type: 'vector', url: FLAT_CIRCLE_ICON_URL, color: '#ffd500', scale: 1, opacity: 100 }} onClose={() => setPlacemarkDraft(null)} onSelect={(icon, name) => {
      onSave({ coordinates: placemarkDraft.coordinates, distance: 0, geometryType: 'Point', tool: 'placemark', name, icon });
      setPlacemarkDraft(null);
      setPoints([]);
      onModeChange(null);
    }} />}
    <div className="map-tool-overlay" aria-label={mode === 'box' ? 'Drag a rectangle to zoom' : 'Click map points to measure'}
      onPointerDown={(event) => { if (!event.isPrimary || event.button !== 0) return; origin.current = point(event); event.currentTarget.setPointerCapture(event.pointerId); }}
      onPointerMove={(event) => { if (mode === 'box' && origin.current) setBox(rectangle(origin.current, point(event))); else if (isCircle && points.length === 1) { const p = point(event); const location = map.unproject([p.x, p.y]); setCircleHover([location.lng, location.lat]); } }}
      onPointerUp={(event) => {
        if (!origin.current) return;
        const end = point(event); const rect = rectangle(origin.current, end); origin.current = null; setBox(null);
        if (mode === 'box' && rect.width >= 8 && rect.height >= 8) {
          const a = map.unproject([rect.left, rect.top]); const b = map.unproject([rect.left + rect.width, rect.top + rect.height]);
          map.fitBounds([[Math.min(a.lng, b.lng), Math.min(a.lat, b.lat)], [Math.max(a.lng, b.lng), Math.max(a.lat, b.lat)]], { padding: 20, duration: 400 }); onModeChange(null);
        } else if (isDrawing && rect.width < 8 && rect.height < 8) {
          const location = map.unproject([end.x, end.y]); setCircleHover(null); setPoints((previous) => isPlacemark || ((mode === 'ruler' || isCircle) && previous.length >= 2) ? [[location.lng, location.lat]] : [...previous, [location.lng, location.lat]]);
        }
      }} onPointerCancel={() => { origin.current = null; setBox(null); }}>
      {box && <div className="map-tool-rectangle" style={box} />}
    </div>
    {mode !== 'box' && createPortal(<div ref={panelRef} className={`map-tool-panel floating-map-tool${isRuler || isCircle ? ' ruler-panel' : ''}${isCircle ? ' circle-panel' : ''}`} role="region" aria-label={toolTitle}>
      <div className="map-tool-title draggable-window-header" {...dragHandle}><strong>{toolTitle}</strong><button type="button" aria-label="Close map tool" onClick={() => onModeChange(null)}>×</button></div>
      {isCircle ? <>
        <p>Measure the circumference or area of a circle on the ground. Click the center, then the edge.</p>
        <div className="ruler-measurement-grid circle-measurements">
          <label htmlFor="circle-radius-unit">Radius</label><output aria-label="Circle radius">{value.toFixed(2)}</output><select id="circle-radius-unit" value={unit} onChange={event => setUnit(event.target.value)}><option value="km">Kilometers</option><option value="m">Meters</option><option value="mi">Miles</option><option value="ft">Feet</option></select>
          <label htmlFor="circle-area-unit">Area</label><output aria-label="Circle area">{(circle.area / ({ km2: 1e6, m2: 1, ha: 10000, mi2: 2589988.110336 }[areaUnit])).toFixed(2)}</output><select id="circle-area-unit" value={areaUnit} onChange={event => setAreaUnit(event.target.value)}><option value="km2">Square Kilometers</option><option value="m2">Square Meters</option><option value="ha">Hectares</option><option value="mi2">Square Miles</option></select>
          <span>Circumference</span><output aria-label="Circle circumference">{(circle.circumference / ({ m: 1, km: 1000, mi: 1609.344, ft: .3048 }[unit])).toFixed(2)}</output><span>{unitLabel}</span>
        </div>
        <div className="ruler-actions"><span>{points.length} / 2 points</span><button type="button" disabled={points.length !== 2 || distance <= 0} onClick={() => openGeometryProperties({ coordinates: measurementCircle(points, 192), distance: circle.circumference, radius: distance, geometryType: 'Polygon', area: circle.area })}>Save</button><button type="button" disabled={!points.length} onClick={() => { setPoints([]); setCircleHover(null); }}>Clear</button></div>
      </> : isPlacemark ? <><p>Click the map to position your placemark.</p>{points.length > 0 && <p>{points[0][1].toFixed(6)}, {points[0][0].toFixed(6)}</p>}<div className="ruler-actions"><button type="button" disabled={!points.length} onClick={openPlacemarkPicker}>Save</button><button type="button" disabled={!points.length} onClick={() => setPoints([])}>Clear</button></div></> : <>
        {mode === 'path' && <p>Click multiple points to draw a path, then Save.</p>}
        <div className="ruler-measurement-grid">
          <label htmlFor="ruler-distance-unit">{shape === 'line' ? 'Distance' : 'Perimeter'}</label>
          <output aria-label="Measured distance">{value.toLocaleString(undefined, { maximumFractionDigits: unit === 'km' || unit === 'mi' ? 3 : 1 })}</output>
          <select id="ruler-distance-unit" aria-label="Ruler distance unit" value={unit} onChange={(event) => setUnit(event.target.value)}><option value="m">Meters</option><option value="km">Kilometers</option><option value="mi">Miles</option><option value="ft">Feet</option></select>
          {shape === 'line' ? <>
            <label htmlFor="ruler-azimuth-unit">Azimuth</label>
            <output aria-label="Measured azimuth" title={bearing == null ? 'Select two points' : `Start → End · ${direction}`}>{bearing == null ? '—' : (angleUnit === 'degrees' ? bearing : bearing * Math.PI / 180).toLocaleString(undefined, { maximumFractionDigits: angleUnit === 'degrees' ? 2 : 4 })}</output>
            <select id="ruler-azimuth-unit" aria-label="Azimuth unit" value={angleUnit} onChange={(event) => setAngleUnit(event.target.value)}><option value="degrees">Degrees</option><option value="radians">Radians</option></select>
          </> : <><span>Area</span><output aria-label="Measured area">{(area >= 1e6 ? area / 1e6 : area).toLocaleString(undefined, { maximumFractionDigits: area >= 1e6 ? 3 : 1 })}</output><span className="ruler-area-unit">{area >= 1e6 ? 'km²' : 'm²'}</span></>}
        </div>
        <div className="ruler-actions"><span>{points.length} {points.length === 1 ? 'point' : 'points'}</span><button type="button" disabled={points.length < (shape === 'polygon' ? 3 : 2) || distance <= 0} onClick={() => openGeometryProperties({ coordinates: points.map(p => [...p]), distance, geometryType: shape === 'polygon' ? 'Polygon' : 'LineString', area, bearing })}>Save</button><button type="button" disabled={!points.length} onClick={() => setPoints((previous) => previous.slice(0, -1))}>Undo</button><button type="button" disabled={!points.length} onClick={() => setPoints([])}>Clear</button></div>
      </>}
    </div>, document.body)}
  </>;
};
