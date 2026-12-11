import { getSiteMarkerStyles, isFlatCircleMarker, createCircleIconDataUrl, DEFAULT_SITE_ICON } from './siteMarkers';

export const exportKMZ = async (options, onProgress = () => {}) => {
  if (!options.filteredData?.length) throw new Error('No data rows available to export.');
  const styles = getSiteMarkerStyles({ siteIcon: options.kmlIconConfig || DEFAULT_SITE_ICON, siteCategoryIcons: options.siteCategoryIcons || {}, siteColorMode: options.siteColorMode || 'default', legends: options.legends, defaultSiteColor: options.defaultSiteColor || '#22c55e' });
  const iconAssets = {};
  const assetPaths = new Map();
  const circleImages = new Map();
  const assetUrl = url => {
    if (!url?.startsWith('data:image/png;base64,')) return url;
    if (!assetPaths.has(url)) {
      const path = `icons/custom-site-${assetPaths.size}.png`;
      assetPaths.set(url, path);
      iconAssets[path] = url.split(',')[1];
    }
    return assetPaths.get(url);
  };
  const markerStyles = styles.map(style => {
    const centered = isFlatCircleMarker(style);
    if (centered && !circleImages.has(style.color)) circleImages.set(style.color, createCircleIconDataUrl(style.color));
    return { ...style, exportCentered: centered, exportUrl: assetUrl(centered ? circleImages.get(style.color) : style.type === 'ge_icon' && style.url ? style.url : 'https://www.google.com/mapfiles/kml/shapes/shaded_dot.png') };
  });
  const worker = new Worker(new URL('./kmz.worker.js', import.meta.url), { type: 'module' });
  try {
    const result = await new Promise((resolve, reject) => {
      worker.onmessage = ({ data }) => {
        if (data.type === 'progress') onProgress(data.progress);
        else if (data.type === 'error') reject(new Error(data.message));
        else if (data.type === 'complete') resolve(data);
      };
      worker.onerror = event => reject(new Error(event.message || 'KMZ export failed.'));
      worker.onmessageerror = () => reject(new Error('Could not read the exported KMZ.'));
      worker.postMessage({ ...options, markerStyles, iconAssets });
    });
    const blob = new Blob([result.bytes], { type: 'application/vnd.google-earth.kmz' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = result.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return result;
  } finally { worker.terminate(); }
};
