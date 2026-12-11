const parseCoordinate = (value) => {
  if (typeof value === 'number') return value;
  return Number(String(value ?? '').trim().replace(',', '.') || NaN);
};

export function* getMappedPoints(rows, mapping) {
  const { SiteName, Latitude, Longitude } = mapping;
  if (!Latitude || !Longitude) return;

  const seen = new Set();
  for (const [rowIndex, row] of rows.entries()) {
    const lat = parseCoordinate(row[Latitude]);
    const lon = parseCoordinate(row[Longitude]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;

    const label = SiteName ? String(row[SiteName] ?? '').trim() : '';
    const key = label ? JSON.stringify([label.toLowerCase(), lat, lon]) : 'row-' + rowIndex;
    if (seen.has(key)) continue;
    seen.add(key);
    yield { row, rowIndex, key, name: label || 'Point ' + (rowIndex + 1), lat, lon };
  }
}
