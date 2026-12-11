import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDraggableWindow } from './useDraggableWindow';
import { measurementStyle } from '../../utils/measurements';

const tabs = ['Description', 'Style, Color', 'View', 'Altitude', 'Measurements'];
const titles = { polygon: 'Polygon', path: 'Path', circle: 'Circle', ruler: 'Ruler Line' };
const clamp = (value, min, max, fallback) => Number.isFinite(Number(value)) ? Math.max(min, Math.min(max, Number(value))) : fallback;
const distanceUnits = { km: 1000, m: 1, mi: 1609.344, ft: .3048 };
const areaUnits = { 'km²': 1e6, 'm²': 1, ha: 10000, 'mi²': 2589988.110336 };

export const GeometryProperties = ({ item, isNew = false, onClose, onSave }) => {
  const style = measurementStyle(item);
  const [tab, setTab] = useState('Description');
  const [draft, setDraft] = useState(() => ({ name: item.name, description: item.description || '', attachments: item.attachments || [], color: style.color, width: style.width, lineOpacity: item.lineOpacity ?? 100, fillColor: item.fillColor || style.color, fillOpacity: item.fillOpacity ?? (style.kind === 'circle' ? 0 : 18), altitudeMode: item.altitudeMode || 'clampToGround', altitude: item.altitude ?? 0, view: item.view || null }));
  const [distanceUnit, setDistanceUnit] = useState('km');
  const [areaUnit, setAreaUnit] = useState('km²');
  const [attachmentType, setAttachmentType] = useState(null);
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [error, setError] = useState('');
  const dialogRef = useRef(null);
  const fileRef = useRef(null);
  const dragHandle = useDraggableWindow(dialogRef);
  const polygon = item.geometryType === 'Polygon';
  const update = (key, value) => setDraft(old => ({ ...old, [key]: value }));
  const view = draft.view || { longitude: item.coordinates[0][0], latitude: item.coordinates[0][1], zoom: 15, bearing: 0, pitch: 0 };
  const updateView = (key, value) => update('view', { ...view, [key]: value });
  useEffect(() => { const previous = document.activeElement; dialogRef.current?.focus(); return () => previous?.focus(); }, []);
  const addAttachment = () => {
    try { const url = new URL(attachmentUrl.trim()); if (!['https:', 'http:'].includes(url.protocol)) throw new Error(); update('attachments', [...draft.attachments, { type: attachmentType, url: url.href }]); setAttachmentType(null); setAttachmentUrl(''); setError(''); }
    catch { setError('Enter a valid HTTP or HTTPS URL.'); }
  };
  const addLocalImage = event => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type) || file.size > 1024 * 1024) { setError('Choose a PNG, JPEG, GIF or WebP image under 1 MB.'); return; }
    const reader = new FileReader(); reader.onload = () => setDraft(old => ({ ...old, attachments: [...old.attachments, { type: 'image', url: reader.result, name: file.name }] })); reader.readAsDataURL(file);
  };
  const save = () => {
    const name = draft.name.trim().replace(/\.kml$/i, '').trim();
    if (!name) { setError('Enter a name.'); return; }
    const savedView = draft.view ? { longitude: clamp(view.longitude, -180, 180, 0), latitude: clamp(view.latitude, -85, 85, 0), zoom: clamp(view.zoom, 0, 22, 15), bearing: clamp(view.bearing, -180, 180, 0), pitch: clamp(view.pitch, 0, 60, 0) } : null;
    onSave({ ...draft, name, width: clamp(draft.width, 1, 20, style.width), lineOpacity: clamp(draft.lineOpacity, 0, 100, 100), fillOpacity: clamp(draft.fillOpacity, 0, 100, 18), altitude: clamp(draft.altitude, -10000, 100000, 0), view: savedView });
    onClose();
  };
  const format = (value, divisor) => (Number(value || 0) / divisor).toLocaleString(undefined, { maximumFractionDigits: 3 });
  return createPortal(<div className="earth-icon-overlay" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="earth-icon-dialog geometry-properties-dialog" role="dialog" aria-modal="true" aria-labelledby="geometry-dialog-title" ref={dialogRef} tabIndex={-1} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } }}>
      <header className="earth-icon-titlebar draggable-window-header" {...dragHandle}><div className="earth-window-controls"><button type="button" aria-label="Close properties" onClick={onClose} /><span /><span /></div><span id="geometry-dialog-title">{isNew ? 'New' : 'Edit'} {titles[style.kind] || 'Geometry'}</span></header>
      <div className="geometry-properties-content">
        <label className="geometry-name">Name: <input aria-label="Geometry name" value={draft.name} onChange={e => update('name', e.target.value)} /></label>
        <div className="geometry-property-tabs" role="tablist">{tabs.map(label => <button key={label} type="button" role="tab" aria-selected={tab === label} onClick={() => { setTab(label); setError(''); }}>{label}</button>)}</div>
        <div className="geometry-property-panel" role="tabpanel" aria-label={tab}>
          {tab === 'Description' && <>
            <div className="geometry-attachment-actions"><button type="button" onClick={() => { setAttachmentType('link'); setAttachmentUrl(''); }}>Add link...</button><button type="button" onClick={() => { setAttachmentType('image'); setAttachmentUrl(''); }}>Add web image...</button><button type="button" onClick={() => fileRef.current?.click()}>Add local image...</button><input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={addLocalImage} /></div>
            {attachmentType && <div className="geometry-url-row"><input type="url" aria-label="Attachment URL" placeholder="https://..." value={attachmentUrl} onChange={e => setAttachmentUrl(e.target.value)} /><button type="button" onClick={addAttachment}>Add</button><button type="button" onClick={() => setAttachmentType(null)}>Cancel</button></div>}
            <textarea aria-label="Description" value={draft.description} onChange={e => update('description', e.target.value)} />
            {!!draft.attachments.length && <div className="geometry-attachments">{draft.attachments.map((a, i) => <div key={i}><span>{a.name || a.url}</span><button type="button" aria-label={`Remove attachment ${i + 1}`} onClick={() => update('attachments', draft.attachments.filter((_, index) => index !== i))}>Remove</button></div>)}</div>}
          </>}
          {tab === 'Style, Color' && <>
            <fieldset><legend>Line</legend><div className="geometry-style-grid"><label>Color <input type="color" aria-label="Line color" value={draft.color} onChange={e => update('color', e.target.value)} /></label><label>Width <input type="number" min="1" max="20" step="0.5" value={draft.width} onChange={e => update('width', e.target.value)} /> px</label><label>Opacity <input type="number" min="0" max="100" value={draft.lineOpacity} onChange={e => update('lineOpacity', e.target.value)} /> %</label></div></fieldset>
            {polygon && <fieldset><legend>Area</legend><div className="geometry-style-grid"><label>Color <input type="color" aria-label="Fill color" value={draft.fillColor} onChange={e => update('fillColor', e.target.value)} /></label><label>Opacity <input type="number" min="0" max="100" value={draft.fillOpacity} onChange={e => update('fillOpacity', e.target.value)} /> %</label></div></fieldset>}
            <div className="geometry-style-preview" style={{ border: `${clamp(draft.width, 1, 20, 3)}px solid ${draft.color}${Math.round(clamp(draft.lineOpacity, 0, 100, 100) * 2.55).toString(16).padStart(2, '0')}`, background: polygon ? `${draft.fillColor}${Math.round(clamp(draft.fillOpacity, 0, 100, 18) * 2.55).toString(16).padStart(2, '0')}` : 'transparent', borderRadius: style.kind === 'circle' ? '50%' : '3px', height: polygon ? 80 : 0 }} />
          </>}
          {tab === 'View' && <><p>Set the map view used when you open this saved feature. Leave unset to fit the geometry automatically.</p><label className="geometry-check"><input type="checkbox" checked={!!draft.view} onChange={e => update('view', e.target.checked ? view : null)} /> Use custom view</label><div className="geometry-form-grid">{[['longitude','Longitude'],['latitude','Latitude'],['zoom','Zoom'],['bearing','Heading (°)'],['pitch','Tilt (°)']].map(([key,label]) => <label key={key}>{label}<input disabled={!draft.view} type="number" step="any" value={view[key]} onChange={e => updateView(key, e.target.value)} /></label>)}</div></>}
          {tab === 'Altitude' && <><label className="geometry-select-label">Altitude mode <select value={draft.altitudeMode} onChange={e => update('altitudeMode', e.target.value)}><option value="clampToGround">Clamped to ground</option><option value="relativeToGround">Relative to ground</option><option value="absolute">Absolute</option></select></label><label className="geometry-select-label">Altitude (m) <input type="number" disabled={draft.altitudeMode === 'clampToGround'} value={draft.altitude} onChange={e => update('altitude', e.target.value)} /></label><p>Altitude is included in exported KML. The current map preview displays ground geometry.</p></>}
          {tab === 'Measurements' && <><p>Ground measurements calculated from the selected coordinates.</p><div className="geometry-measurements"><span>{polygon ? (style.kind === 'circle' ? 'Circumference' : 'Perimeter') : 'Length'}</span><strong>{format(item.distance, distanceUnits[distanceUnit])}</strong><select aria-label="Distance unit" value={distanceUnit} onChange={e => setDistanceUnit(e.target.value)}>{Object.keys(distanceUnits).map(unit => <option key={unit}>{unit}</option>)}</select>{polygon && <><span>Area</span><strong>{format(item.area, areaUnits[areaUnit])}</strong><select aria-label="Area unit" value={areaUnit} onChange={e => setAreaUnit(e.target.value)}>{Object.keys(areaUnits).map(unit => <option key={unit}>{unit}</option>)}</select></>}{style.kind === 'circle' && <><span>Radius</span><strong>{format(item.radius ?? 6371008.8 * Math.acos(1 - (item.area || 0) / (2 * Math.PI * 6371008.8 ** 2)), distanceUnits[distanceUnit])}</strong><span>{distanceUnit}</span></>}{item.bearing != null && <><span>Azimuth</span><strong>{item.bearing.toFixed(2)}</strong><span>°</span></>}</div></>}
        </div>
        {error && <p className="earth-icon-error" role="alert">{error}</p>}
      </div>
      <footer className="earth-icon-footer geometry-properties-footer"><button type="button" onClick={onClose}>Cancel</button><button type="button" className="earth-icon-primary" onClick={save}>OK</button></footer>
    </div>
  </div>, document.body);
};
