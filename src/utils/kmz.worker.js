import { createKMZBytes } from './kmzCore.js';

self.onmessage = ({ data }) => {
  try {
    const result = createKMZBytes({ ...data, onProgress: progress => self.postMessage({ type: 'progress', progress }) });
    self.postMessage({ type: 'complete', ...result }, [result.bytes.buffer]);
  } catch (error) {
    self.postMessage({ type: 'error', message: error.message || 'KMZ export failed.' });
  }
};
