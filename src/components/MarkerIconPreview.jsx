import React, { useId } from 'react';
import { VECTOR_CIRCLE_ICON_URL, FLAT_CIRCLE_ICON_URL } from '../constants/icons';

export const MarkerIconPreview = ({ url, color = '#ffffff', size = 28, opacity = 100, label = 'Marker icon' }) => {
  const id = `marker-tint-${useId().replace(/:/g, '')}`;
  const channels = [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16) / 255);
  return <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={label} style={{ display: 'block', flexShrink: 0, maxWidth: size, maxHeight: size, opacity: opacity / 100 }}>
    <defs><filter id={id} colorInterpolationFilters="sRGB"><feComponentTransfer>
      <feFuncR type="linear" slope={channels[0]} /><feFuncG type="linear" slope={channels[1]} /><feFuncB type="linear" slope={channels[2]} />
    </feComponentTransfer></filter></defs>
    {(url === VECTOR_CIRCLE_ICON_URL || url === FLAT_CIRCLE_ICON_URL)
      ? <circle cx="32" cy="32" r="24" fill={color} stroke="#ffffff" strokeWidth="4" />
      : <image href={url} width="64" height="64" preserveAspectRatio="xMidYMid meet" filter={color.toLowerCase() === '#ffffff' ? undefined : `url(#${id})`} />}
  </svg>;
};
