import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';

const dms = (value, latitude) => {
  const seconds = Math.round(Math.abs(value) * 3600);
  const degrees = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${degrees}°${String(minutes).padStart(2, '0')}′${String(seconds % 60).padStart(2, '0')}″ ${latitude ? value < 0 ? 'S' : 'N' : value < 0 ? 'W' : 'E'}`;
};

export const MapNavigation = ({ map }) => {
  const scaleHost = useRef(null);
  const [camera, setCamera] = useState({ zoom: 11, bearing: 0, pitch: 0, lng: 96.1951, lat: 16.8661 });
  useEffect(() => {
    if (!map) return;
    let frame = 0;
    let pointer = null;
    const update = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const center = pointer || map.getCenter();
        setCamera({ zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch(), lng: center.lng, lat: center.lat });
      });
    };
    const move = () => { pointer = null; update(); };
    const mouse = (event) => { pointer = event.lngLat; update(); };
    map.on('move', move); map.on('mousemove', mouse); map.on('mouseout', move);
    const scale = new maplibregl.ScaleControl({ maxWidth: 90, unit: 'metric' });
    scaleHost.current?.appendChild(scale.onAdd(map));
    update();
    return () => { cancelAnimationFrame(frame); map.off('move', move); map.off('mousemove', mouse); map.off('mouseout', move); scale.onRemove(); };
  }, [map]);

  return (
    <div className="earth-map-status" aria-label="Map position">
      <div ref={scaleHost} className="map-status-scale" />
      <span>{dms(camera.lat, true)}</span><span>{dms(camera.lng, false)}</span>
      <span>Zoom {camera.zoom.toFixed(1)}</span><span>Tilt {Math.round(camera.pitch)}°</span>
    </div>
  );
};
