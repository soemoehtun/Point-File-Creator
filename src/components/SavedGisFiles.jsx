import React, { useState } from 'react';
import { Download, Trash2, Pencil } from 'lucide-react';
import { downloadMeasurement, measurementKind, measurementIcon, measurementStyle } from '../utils/measurements';
import { IconPicker } from './Modal/IconPicker';
import { GeometryProperties } from './Modal/GeometryProperties';
import { MarkerIconPreview } from './MarkerIconPreview';

const SavedFeaturePreview = ({ item }) => {
  if (item.geometryType === 'Point') {
    const icon = measurementIcon(item);
    return <span className="saved-feature-preview">{icon.type !== 'none' && icon.url && <MarkerIconPreview url={icon.url} color={icon.color} opacity={icon.opacity} size={20} label={icon.name || 'Placemark icon'} />}</span>;
  }
  const { kind, color, width } = measurementStyle(item);
  const polygon = item.geometryType === 'Polygon';
  const coords = item.coordinates;
  const origin = coords[0];
  const latitudeScale = Math.max(.01, Math.cos(origin[1] * Math.PI / 180));
  const points = coords.map(([lng, lat]) => [(((lng - origin[0] + 540) % 360) - 180) * latitudeScale, -(lat - origin[1])]);
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys), maxX = Math.max(...xs), maxY = Math.max(...ys);
  const extent = Math.max(maxX - minX, maxY - minY, 1e-9);
  const scale = 17 / extent;
  const path = points.map(([x, y], i) => `${i ? 'L' : 'M'}${(12 + (x - (minX + maxX) / 2) * scale).toFixed(2)},${(12 + (y - (minY + maxY) / 2) * scale).toFixed(2)}`).join(' ') + (polygon ? ' Z' : '');
  return <span className="saved-feature-preview"><svg viewBox="0 0 24 24" width="20" height="20" role="img" aria-label={`${kind} style preview`}>
    <path d={path} stroke={color} strokeOpacity={(item.lineOpacity ?? 100) / 100} strokeWidth={Math.max(1.5, Math.min(4, width))} strokeLinejoin="round" strokeLinecap="round" fill={polygon ? item.fillColor || color : 'none'} fillOpacity={polygon ? (item.fillOpacity ?? (kind === 'circle' ? 0 : 18)) / 100 : 0} />
  </svg></span>;
};

export const SavedGisFiles = ({ items, onToggle, onRemove, onZoom, onEdit }) => {
  const [editing, setEditing] = useState(null);
  const [iconEditing, setIconEditing] = useState(null);
  const edit = item => { if (measurementKind(item) === 'placemark') { setEditing(null); setIconEditing(item.id); return; } setEditing(item.id); };
  const iconItem = items.find(item => item.id === iconEditing);
  const geometryItem = items.find(item => item.id === editing);

  return !items.length ? null : (
  <section className="sidebar-section border-top saved-gis-files" aria-label="Saved GIS files">
    <div className="section-kicker">SAVED GIS FILES</div>
    {items.map((item) => <div className="saved-gis-file" key={item.id}>
      <div className="saved-gis-file-heading">
        <label className="saved-gis-visibility" title={`Show or hide ${item.name}`}>
          <input type="checkbox" aria-label={`Show ${item.name}`} checked={item.visible !== false} onChange={() => onToggle(item.id)} />
          <SavedFeaturePreview item={item} />
        </label>
        <div className="saved-gis-info">
          <button type="button" className="saved-gis-name" title="Zoom to feature" onClick={() => onZoom(item)}>{item.name}.kml</button>
          <div className="saved-gis-details"><span>{item.geometryType === 'Point' ? `${item.coordinates[0][1].toFixed(5)}, ${item.coordinates[0][0].toFixed(5)}` : `${(item.distance / 1000).toLocaleString(undefined, { maximumFractionDigits: 3 })} km · ${item.geometryType === 'Polygon' ? `${((item.area || 0) / 1e6).toFixed(3)} km²` : item.bearing != null ? `${item.bearing.toFixed(1)}°` : `${item.coordinates.length} points`}`}</span></div>
        </div>
        <div className="saved-gis-actions">
          <button type="button" aria-label={`Edit ${item.name}`} title="Edit name and style" onClick={() => edit(item)}><Pencil size={13} /></button>
          <button type="button" aria-label={`Download ${item.name} KML`} title="Download KML" onClick={() => downloadMeasurement(item)}><Download size={13} /></button>
          <button type="button" aria-label={`Remove ${item.name}`} title="Remove feature" onClick={() => onRemove(item.id)}><Trash2 size={13} /></button>
        </div>
      </div>
    </div>)}
    {iconItem && <IconPicker isOpen currentIcon={measurementIcon(iconItem)} featureName={iconItem.name} onClose={() => setIconEditing(null)} onSelect={(icon, name) => onEdit(iconItem.id, { name, icon })} />}
    {geometryItem && <GeometryProperties item={geometryItem} onClose={() => setEditing(null)} onSave={changes => onEdit(geometryItem.id, changes)} />}
  </section>
  );
};
