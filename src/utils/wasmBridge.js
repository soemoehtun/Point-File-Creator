// WebAssembly Bridge for Go Runtime

let wasmReady = false;
let wasmInitPromise = null;

export const initWasm = () => {
  if (wasmInitPromise) return wasmInitPromise;

  wasmInitPromise = new Promise(async (resolve) => {
    try {
      if (typeof window === 'undefined' || !window.Go) {
        console.warn('Go wasm_exec runtime not found on window. Running in pure JS mode.');
        resolve(false);
        return;
      }

      const go = new window.Go();
      const response = await fetch('/main.wasm');
      if (!response.ok) {
        console.warn('Failed to fetch /main.wasm (' + response.status + '). Running in pure JS mode.');
        resolve(false);
        return;
      }

      const wasmBuffer = await response.arrayBuffer();
      const result = await WebAssembly.instantiate(wasmBuffer, go.importObject);

      // Run Go runtime in background
      go.run(result.instance);

      // Verify that Go exposed its functions
      if (window.GoWasm_Ready && typeof window.GoWasm_CalculateSectorPolygon === 'function') {
        wasmReady = true;
        console.log('⚡ Go WebAssembly Telecom Engine is active and ready!');
        resolve(true);
      } else {
        console.warn('Go WASM loaded but functions not bound. Running in pure JS mode.');
        resolve(false);
      }
    } catch (err) {
      console.warn('WebAssembly initialization notice:', err.message);
      resolve(false);
    }
  });

  return wasmInitPromise;
};

export const isWasmReady = () => wasmReady;

// High-speed sector polygon computation via Go WASM (or fallback)
export const calculateSectorPolygonWasm = (lat, lon, az, bw, rad) => {
  if (wasmReady && typeof window.GoWasm_CalculateSectorPolygon === 'function') {
    try {
      return window.GoWasm_CalculateSectorPolygon(lat, lon, az, bw, rad);
    } catch (e) {
      console.warn('WASM polygon calculation error, falling back to JS:', e);
    }
  }
  return calculateSectorPolygonFallback(lat, lon, az, bw, rad);
};

// Pure JS Fallback
export const calculateSectorPolygonFallback = (lat, lon, az, bw, rad) => {
  const coords = [];
  const halfBw = bw / 2;
  const segments = 20;
  const latDegm = 111320;
  const lonDegm = 111320 * Math.cos(lat * (Math.PI / 180));
  coords.push([lat, lon]);
  for (let i = 0; i <= segments; i++) {
    const ang = (az - halfBw) + (bw * (i / segments));
    const mathAng = (90 - ang) * (Math.PI / 180);
    const dLon = (Math.cos(mathAng) * rad) / (lonDegm || 111320);
    const dLat = (Math.sin(mathAng) * rad) / latDegm;
    coords.push([lat + dLat, lon + dLon]);
  }
  coords.push([lat, lon]);
  return coords;
};

// High-speed KMZ generation via Go WASM
export const generateKMZWasm = (payload) => {
  // Old engines still export outlines and the unsorted overlapping fills.
  if (window.GoWasm_SectorStyleVersion !== 1) return null;
  // Older cached engines omit the empty Places-panel snippet.
  if (!window.GoWasm_EmptySnippets) return null;
  if (!window.GoWasm_LabelVisibility) return null;
  // An already-open tab may still have an older WASM engine after an update.
  // Use the current JS exporter rather than omit centered icon settings.
  if (payload.sites?.some((site) => site.centered) && !window.GoWasm_CenteredIcons) return null;
  if (wasmReady && typeof window.GoWasm_GenerateKMZ === 'function') {
    try {
      const jsonStr = JSON.stringify(payload);
      const uint8 = window.GoWasm_GenerateKMZ(jsonStr);
      if (uint8 && uint8.length > 0) {
        return uint8;
      }
    } catch (e) {
      console.warn('WASM KMZ generation error, falling back to JS:', e);
    }
  }
  return null;
};
