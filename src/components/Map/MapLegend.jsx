import React, { useMemo } from 'react';
import { X } from 'lucide-react';
import { MarkerIconPreview } from '../MarkerIconPreview';
import { DEFAULT_SITE_ICON, isFlatCircleMarker } from '../../utils/siteMarkers';
import { getMappedPoints } from '../../utils/points';
import { GIS_FEATURE } from '../../utils/gisAppearance';

const LegendSwatch = ({ style, label }) => {
  const color = style?.color || '#22c55e';
  const opacity = (style?.opacity ?? 100) / 100;

  if (style?.type === 'none') {
    return <span className="map-legend-dot is-none" aria-hidden="true" />;
  }

  if (style?.type === 'ge_icon' && style?.url && !isFlatCircleMarker(style)) {
    return (
      <span className="map-legend-icon-wrap" aria-hidden="true">
        <MarkerIconPreview url={style.url} color={color} opacity={style.opacity ?? 100} size={16} label={label} />
      </span>
    );
  }

  return (
    <span
      className="map-legend-dot"
      style={{ backgroundColor: color, opacity }}
      aria-hidden="true"
    />
  );
};

export const MapLegend = ({
  visible = true,
  onClose,
  data = [],
  mapping = {},
  legends = {},
  siteIcon = DEFAULT_SITE_ICON,
  siteCategoryIcons = {},
  defaultSiteColor = '#22c55e',
  siteColorMode = 'default',
  hasDrawn = false,
  originalMode = false,
}) => {
  const legendModel = useMemo(() => {
    if (originalMode) {
      const colorCounts = new Map();
      let total = 0;
      for (const row of data) {
        const feature = row[GIS_FEATURE];
        if (!feature?.geometries?.length) continue;
        total++;
        const color = feature.style?.markerColor || feature.style?.color || '#6366f1';
        colorCounts.set(color, (colorCounts.get(color) || 0) + 1);
      }
      const items = [...colorCounts.entries()].slice(0, 12).map(([color, count], idx) => ({
        key: `${color}-${idx}`,
        label: colorCounts.size === 1 ? 'Imported Points' : `Style ${idx + 1} (${color})`,
        count,
        style: { type: 'vector', color, opacity: 100 },
      }));
      return {
        subtitle: 'Original GIS Style',
        items: items.length ? items : [{
          key: 'original-default',
          label: 'Imported Points',
          count: total,
          style: { type: 'vector', color: '#6366f1', opacity: 100 },
        }],
        emptyNote: total === 0 ? 'No imported points' : '',
      };
    }

    if (siteColorMode === 'category' && mapping?.SiteColorColumn) {
      const col = mapping.SiteColorColumn;
      const counts = new Map();
      for (const pt of getMappedPoints(data, mapping)) {
        const val = String(pt.row[col] ?? '').trim();
        if (val !== '') counts.set(val, (counts.get(val) || 0) + 1);
      }
      const categories = [...new Set([
        ...Object.keys(legends?.siteColor || {}),
        ...Object.keys(siteCategoryIcons || {}),
      ])];
      const items = categories.map((category) => {
        const catStyle = siteCategoryIcons[category];
        const color = catStyle?.color || legends?.siteColor?.[category] || defaultSiteColor;
        return {
          key: category,
          label: category,
          count: hasDrawn ? (counts.get(category) || 0) : null,
          style: {
            ...siteIcon,
            ...catStyle,
            color,
            opacity: catStyle?.opacity ?? siteIcon?.opacity ?? 100,
          },
        };
      });
      return {
        subtitle: col,
        items,
        emptyNote: items.length === 0
          ? 'No categories found'
          : (!hasDrawn ? 'Draw points to display on map' : ''),
      };
    }

    let totalMapped = 0;
    if (hasDrawn) {
      for (const _pt of getMappedPoints(data, mapping)) totalMapped++;
    }

    return {
      subtitle: siteColorMode === 'category' ? 'Select a category column' : 'Single Color',
      items: [{
        key: 'default',
        label: siteIcon?.type === 'none' ? 'No Icon (Hidden)' : (siteIcon?.name || 'Point Marker'),
        count: hasDrawn ? totalMapped : null,
        style: {
          ...siteIcon,
          color: defaultSiteColor,
          opacity: siteIcon?.opacity ?? 100,
        },
      }],
      emptyNote: !hasDrawn
        ? (data.length > 0 ? 'Draw points to display on map' : 'Upload data to display points')
        : '',
    };
  }, [data, mapping, legends, siteIcon, siteCategoryIcons, defaultSiteColor, siteColorMode, hasDrawn, originalMode]);

  if (!visible) return null;

  return (
    <aside className="map-legend-card" aria-label="Map legend">
      <div className="map-legend-header">
        <span className="map-legend-heading" title={legendModel.subtitle || 'Legend'}>
          {legendModel.subtitle || 'Legend'}
        </span>
        {onClose && (
          <button
            type="button"
            className="map-legend-close"
            onClick={onClose}
            aria-label="Hide legend"
            title="Hide legend"
          >
            <X size={13} strokeWidth={2.2} />
          </button>
        )}
      </div>

      <div className="map-legend-body custom-scroll">
        {legendModel.items.length > 0 && (
          <ul className="map-legend-list">
            {legendModel.items.map((item) => (
              <li key={item.key} className="map-legend-item">
                <LegendSwatch style={item.style} label={item.label} />
                <span className="map-legend-label" title={item.label}>{item.label}</span>
                {typeof item.count === 'number' && (
                  <span className="map-legend-count">{item.count.toLocaleString()}</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {legendModel.emptyNote && (
          <div className="map-legend-note">{legendModel.emptyNote}</div>
        )}
      </div>
    </aside>
  );
};
