import { useEffect, useRef } from 'react';

let activeWindowLayer = 1600;

// Pointer capture keeps the drag working even when the pointer leaves the title bar.
export function useDraggableWindow(panelRef) {
  const drag = useRef(null);

  const place = (left, top) => {
    const panel = panelRef.current;
    if (!panel) return;
    const { width, height } = panel.getBoundingClientRect();
    Object.assign(panel.style, {
      position: 'fixed', margin: '0', right: 'auto', bottom: 'auto',
      left: `${Math.max(0, Math.min(left, window.innerWidth - width))}px`,
      top: `${Math.max(0, Math.min(top, window.innerHeight - height))}px`,
    });
  };

  useEffect(() => {
    const keepVisible = () => {
      const panel = panelRef.current;
      if (!panel || !panel.style.left) return;
      const rect = panel.getBoundingClientRect();
      place(rect.left, rect.top);
    };
    window.addEventListener('resize', keepVisible);
    return () => window.removeEventListener('resize', keepVisible);
  }, [panelRef]);

  const finish = (event) => {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };

  return {
    onPointerDown(event) {
      if (!event.isPrimary || event.button !== 0 || event.target.closest('button, input, select, a, textarea')) return;
      const rect = panelRef.current?.getBoundingClientRect();
      if (!rect) return;
      if (!panelRef.current.closest('.earth-icon-overlay')) panelRef.current.style.zIndex = String(++activeWindowLayer);
      drag.current = { id: event.pointerId, x: event.clientX - rect.left, y: event.clientY - rect.top };
      event.currentTarget.setPointerCapture(event.pointerId);
      event.preventDefault();
    },
    onPointerMove(event) {
      const start = drag.current;
      if (start?.id === event.pointerId) place(event.clientX - start.x, event.clientY - start.y);
    },
    onPointerUp: finish,
    onPointerCancel: finish,
    onLostPointerCapture: () => { drag.current = null; },
  };
}
