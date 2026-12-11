export const getKMZNames = (inputFilename) => {
  const filename = String(inputFilename || '').trim().split(/[\\/]/).pop() || '';
  const base = filename.replace(/\.[^.]+$/, '') || 'Point File Export';
  return { docName: base, filename: `${base}.kmz` };
};
