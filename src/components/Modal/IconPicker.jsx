import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MarkerIconPreview } from '../MarkerIconPreview';
import { useDraggableWindow } from './useDraggableWindow';
import { GE_ICON_METADATA, VECTOR_CIRCLE_ICON_URL, FLAT_CIRCLE_ICON_URL } from '../../constants/icons';

// Custom icons stay available during this app session without uploading files.
let customIconLibrary = [];

export const IconPicker = ({ isOpen, onClose, currentIcon, onSelect, onExport, isExportMode = false, featureName }) => {
  if (!isOpen) return null;
  return createPortal(<IconDialog {...{ onClose, currentIcon, onSelect, onExport, isExportMode, featureName }} />, document.body);
};

const IconDialog = ({ onClose, currentIcon, onSelect, onExport, isExportMode, featureName }) => {
  const [nameValue, setNameValue] = useState(featureName ?? '');
  const [url, setUrl] = useState(currentIcon?.type === 'none' ? '' : currentIcon?.url || FLAT_CIRCLE_ICON_URL);
  const [color, setColor] = useState(currentIcon?.color || '#ffffff');
  const [scale, setScale] = useState(currentIcon?.scale ?? 1);
  const [opacity, setOpacity] = useState(currentIcon?.opacity ?? 100);
  const [customIcons, setCustomIcons] = useState(customIconLibrary);
  const [error, setError] = useState('');
  const dialogRef = useRef(null);
  const dragHandle = useDraggableWindow(dialogRef);
  const fileRef = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    dialogRef.current?.focus();
    return () => previousFocus?.focus();
  }, []);

  const selectIcon = (nextUrl) => {
    if (nextUrl !== url) setColor('#ffffff');
    setUrl(nextUrl);
  };

  const apply = () => {
    const name = GE_ICON_METADATA.find((icon) => icon.url === url)?.name
      || customIcons.find((icon) => icon.url === url)?.name || 'Custom Icon';
    const config = {
      type: !url ? 'none' : url === FLAT_CIRCLE_ICON_URL ? 'vector' : 'ge_icon',
      url, name: !url ? 'No Icon' : url === FLAT_CIRCLE_ICON_URL ? 'Circle' : url === VECTOR_CIRCLE_ICON_URL ? 'Shaded Dot' : name,
      color, scale: Math.max(.1, Math.min(10, Number(scale) || 1)),
      opacity: Math.max(0, Math.min(100, Number(opacity) || 0)),
    };
    const renamed = nameValue.trim().replace(/\.kml$/i, '').trim();
    if (featureName !== undefined && !renamed) { setError('Enter a placemark name.'); return; }
    onSelect?.(config, renamed);
    if (isExportMode) onExport?.(config);
    onClose();
  };

  const addCustomIcon = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setError('Choose an image smaller than 2 MB.'); return; }
    const reader = new FileReader();
    reader.onerror = () => setError('The image could not be read.');
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => setError('Choose a valid PNG, JPG, GIF or WebP image.');
      image.onload = () => {
        const canvas = document.createElement('canvas');
        const ratio = Math.min(1, 64 / Math.max(image.width, image.height));
        canvas.width = Math.max(1, Math.round(image.width * ratio));
        canvas.height = Math.max(1, Math.round(image.height * ratio));
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        const icon = { url: canvas.toDataURL('image/png'), name: file.name };
        customIconLibrary = [...customIconLibrary, icon];
        setCustomIcons(customIconLibrary); selectIcon(icon.url); setError('');
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  return <div className="earth-icon-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="earth-icon-dialog" role="dialog" aria-modal="true" aria-label="Icon" tabIndex={-1} ref={dialogRef}
      onKeyDown={(event) => {
        if (event.key === 'Escape') { event.stopPropagation(); onClose(); }
        if (event.key === 'Tab') {
          const controls = [...dialogRef.current.querySelectorAll('button:not(:disabled), input:not([hidden])')];
          const first = controls[0], last = controls[controls.length - 1];
          if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) { event.preventDefault(); last?.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        }
      }}>
      <div className="earth-icon-settings" {...dragHandle}>
        <div className="earth-icon-preview">{url && <MarkerIconPreview url={url} color={color} opacity={opacity} size={40} label="Selected icon" />}</div>
        <div className="earth-icon-options">
          {featureName !== undefined && <label className="earth-icon-name">Name: <input aria-label="Placemark name" value={nameValue} onChange={event => setNameValue(event.target.value)} /></label>}
          <div className="earth-icon-fields">
            <label>Color: <input aria-label="Icon color" type="color" value={color} onChange={(event) => setColor(event.target.value)} /></label>
            <label>Scale: <input aria-label="Icon scale" type="number" min="0.1" max="10" step="0.1" value={scale} onChange={(event) => setScale(event.target.value)} /></label>
            <label>Opacity: <span className="earth-opacity-input"><input aria-label="Icon opacity" type="number" min="0" max="100" step="1" value={opacity} onChange={(event) => setOpacity(event.target.value)} /><span>%</span></span></label>
          </div>
          <input className="earth-icon-url" aria-label="Icon URL" value={url === FLAT_CIRCLE_ICON_URL ? 'Circle (white outline)' : url.startsWith('data:') ? 'Custom image' : url} readOnly />
        </div>
      </div>
      <div className="earth-icon-grid" aria-label="Google Earth icons">
        <button type="button" title="Circle (white outline)" aria-label="Circle (white outline)" aria-pressed={url === FLAT_CIRCLE_ICON_URL} onClick={() => selectIcon(FLAT_CIRCLE_ICON_URL)}>
          <MarkerIconPreview url={FLAT_CIRCLE_ICON_URL} color={url === FLAT_CIRCLE_ICON_URL ? color : '#f59e0b'} size={32} />
        </button>
        {[...GE_ICON_METADATA, ...customIcons].map((icon) => <button type="button" key={icon.url} title={icon.name} aria-label={icon.name} aria-pressed={url === icon.url} onClick={() => selectIcon(icon.url)}>
          <img src={icon.url} alt="" loading="lazy" />
        </button>)}
      </div>
      {error && <p className="earth-icon-error" role="alert">{error}</p>}
      <footer className="earth-icon-footer">
        <input ref={fileRef} type="file" accept=".png,.jpg,.jpeg,.gif,.webp" hidden onChange={addCustomIcon} />
        <button type="button" onClick={() => fileRef.current?.click()}>Add Custom Icon...</button>
        <button type="button" disabled={!customIcons.length} onClick={() => { if (customIcons.some((icon) => icon.url === url)) selectIcon(VECTOR_CIRCLE_ICON_URL); customIconLibrary = []; setCustomIcons([]); }}>Clear Custom Icons</button>
        <button type="button" className={!url ? 'earth-icon-primary' : ''} onClick={() => setUrl('')}>No Icon</button>
        <div className="earth-icon-footer-space" />
        <button type="button" onClick={onClose}>Cancel</button>
        <button type="button" onClick={apply}>{isExportMode ? 'Export KMZ' : 'OK'}</button>
      </footer>
    </div>
  </div>;
};

export const ModernIconPicker = IconPicker;
export default IconPicker;
