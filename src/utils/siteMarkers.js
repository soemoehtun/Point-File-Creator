import { VECTOR_CIRCLE_ICON_URL, FLAT_CIRCLE_ICON_URL } from '../constants/icons.js';

export const DEFAULT_SITE_ICON = { type: 'vector', url: '', name: 'Point Dot' };

// The map and KMZ exporter share the same default/category marker settings.
export const getSiteMarkerStyles = ({ siteIcon = DEFAULT_SITE_ICON, siteCategoryIcons = {}, siteColorMode = 'default', legends = {}, defaultSiteColor = '#22c55e' }) => {
  const defaultStyle = { ...siteIcon, key: 'default', color: defaultSiteColor, scale: 1, opacity: siteIcon.opacity ?? 100 };
  if (siteColorMode === 'default') return [defaultStyle];
  const categories = new Set([...Object.keys(legends.siteColor || {}), ...Object.keys(siteCategoryIcons)]);
  return [defaultStyle, ...[...categories].map((category) => ({
    ...siteIcon, ...siteCategoryIcons[category], key: `category:${category}`,
    color: siteCategoryIcons[category]?.color || legends.siteColor?.[category] || '#ffffff',
    scale: siteCategoryIcons[category]?.scale ?? 1,
    opacity: siteCategoryIcons[category]?.opacity ?? siteIcon.opacity ?? 100,
  }))];
};

export const siteMarkerKey = (row, mapping, mode) => mode !== 'default' && mapping.SiteColorColumn
  ? `category:${String(row[mapping.SiteColorColumn] ?? '').trim()}` : 'default';

// Assign automatic dot colors once; preserve manually selected category icons.
export const assignCategoryIcons = (categories, existing = {}, random = Math.random) => {
  const assigned = { ...existing };
  const palette = ['#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16', '#6366f1', '#f97316'];
  for (let i = palette.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [palette[i], palette[j]] = [palette[j], palette[i]];
  }
  const usedColors = new Set(categories.map((category) => existing[category]?.autoDot ? existing[category].color : null).filter(Boolean));
  let available = palette.filter((color) => !usedColors.has(color));
  if (!available.length) available = palette;
  let index = 0;
  for (const category of categories) {
    if (assigned[category]?.colorIsCustom || assigned[category]?.autoDot) continue;
    assigned[category] = { type: 'ge_icon', url: VECTOR_CIRCLE_ICON_URL, name: 'Shaded Dot',
      color: available[index++ % available.length], scale: 1, opacity: 100, autoDot: true };
  }
  return assigned;
};

// Dot images represent a coordinate at their center, unlike bottom-anchored pins.
// Use a GPU circle so every default/category dot is centered on its coordinate.
export const getMapMarkerStyles = (settings) => getSiteMarkerStyles(settings).map((style) =>
  isFlatCircleMarker(style)
    ? { ...style, type: 'vector' } : style);

export const isFlatCircleMarker = (style) => style.type !== 'none' &&
  (style.type === 'vector' || style.url === FLAT_CIRCLE_ICON_URL || style.url === VECTOR_CIRCLE_ICON_URL);

// Rasterize once per color for KMZ: the white outline is baked in, never tinted.
export const createCircleIconDataUrl = (color) => {
  const canvas = document.createElement('canvas');
  canvas.width = 64; canvas.height = 64;
  const context = canvas.getContext('2d');
  context.beginPath(); context.arc(32, 32, 14, 0, Math.PI * 2);
  context.fillStyle = color; context.fill();
  context.lineWidth = 3; context.strokeStyle = '#ffffff'; context.stroke();
  return canvas.toDataURL('image/png');
};
