import React, { useEffect, useRef } from 'react';

// Draw once per resize: irregular, faint stars without a repeating texture or an animation loop.
export const SpaceBackground = () => {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const draw = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      const context = canvas.getContext('2d');
      if (!context) return;
      context.scale(ratio, ratio);
      context.fillStyle = '#020305'; context.fillRect(0, 0, width, height);
      let seed = 90731;
      const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 0) / 4294967296; };
      const count = Math.round(width * height / 1800);
      for (let i = 0; i < count; i++) {
        const x = random() * width; const y = random() * height;
        const brightness = random(); const radius = brightness > .985 ? 1.1 : .25 + random() * .45;
        const color = random();
        context.fillStyle = color < .12 ? `rgba(168,193,226,${.15 + brightness * .65})` : color > .93 ? `rgba(226,207,175,${.15 + brightness * .65})` : `rgba(225,231,239,${.12 + brightness * .7})`;
        context.beginPath(); context.arc(x, y, radius, 0, Math.PI * 2); context.fill();
        if (brightness > .985) {
          const glow = context.createRadialGradient(x, y, 0, x, y, 3);
          glow.addColorStop(0, 'rgba(220,230,255,.12)'); glow.addColorStop(1, 'rgba(220,230,255,0)');
          context.fillStyle = glow; context.fillRect(x - 3, y - 3, 6, 6);
        }
      }
      // A subtle, uneven band of distant stars instead of a visible tiled pattern.
      for (let i = 0; i < count * 3; i++) {
        const x = random() * width; const spread = (random() + random() + random() - 1.5) * height * .3;
        const y = height * .18 + x / width * height * .7 + spread;
        context.fillStyle = `rgba(126,143,169,${.015 + random() * .07})`;
        context.fillRect(x, y, .5 + random(), .5 + random());
      }
    };
    const observer = new ResizeObserver(draw); observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  return <canvas className="space-background" ref={canvasRef} aria-hidden="true" />;
};
