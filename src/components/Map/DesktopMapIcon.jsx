import React from 'react';
import { ScanSearch, Pin, Pentagon, Waypoints, Circle, Ruler, Layers } from 'lucide-react';

const icons = {
  box: ScanSearch,
  placemark: Pin,
  polygon: Pentagon,
  path: Waypoints,
  circle: Circle,
  ruler: Ruler,
  layers: Layers,
};

export const DesktopMapIcon = ({ kind }) => {
  const Icon = icons[kind] || Layers;
  return <Icon size={20} strokeWidth={1.8} className="desktop-map-icon" aria-hidden="true" />;
};
