import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, Download, Search, X } from 'lucide-react';
import Papa from 'papaparse';

const PAGE_SIZE = 100;
const displayValue = (value) => value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);

export const DataPreview = ({ data, headers, onClose }) => {
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState(null);
  useEffect(() => { setPage(0); setQuery(''); setSort(null); }, [data]);
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const result = data.map((row, index) => ({ row, index })).filter(({ row }) => !needle || headers.some((header) => displayValue(row[header]).toLowerCase().includes(needle)));
    if (sort) result.sort((a, b) => displayValue(a.row[sort.column]).localeCompare(displayValue(b.row[sort.column]), undefined, { numeric: true, sensitivity: 'base' }) * sort.direction);
    return result;
  }, [data, headers, query, sort]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const start = currentPage * PAGE_SIZE;
  const exportCSV = () => {
    const csv = Papa.unparse({ fields: headers, data: rows.map(({ row }) => headers.map((header) => displayValue(row[header]))) }, { escapeFormulae: true });
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url; link.download = 'Site Data.csv'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section id="import-preview" className="map-data-preview" aria-label="Data preview">
      <div className="data-preview-heading">
        <label className="data-preview-search"><Search size={15} aria-hidden="true" /><input aria-label="Search preview rows" placeholder="Search rows or attributes..." value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} /></label>
        <span className="data-preview-count" aria-live="polite">{rows.length.toLocaleString()}{query ? ` / ${data.length.toLocaleString()}` : ''} rows</span>
        <button type="button" className="data-preview-export" onClick={exportCSV} disabled={!rows.length}><Download size={14} aria-hidden="true" />Export CSV</button>
        {onClose && <button type="button" className="data-preview-close" aria-label="Close data preview" onClick={onClose}><X size={16} aria-hidden="true" /></button>}
      </div>
      <div className="data-preview-scroll" tabIndex={0} aria-label="Preview table">
        <table>
          <thead><tr><th scope="col" className="data-preview-row-number">#</th>{headers.map((header) => <th scope="col" key={header} aria-sort={sort?.column === header ? sort.direction === 1 ? 'ascending' : 'descending' : 'none'}><button type="button" onClick={() => { setSort({ column: header, direction: sort?.column === header ? -sort.direction : 1 }); setPage(0); }}>{header}<ArrowDownUp size={12} aria-hidden="true" /></button></th>)}</tr></thead>
          <tbody>{rows.slice(start, start + PAGE_SIZE).map(({ row, index }, offset) => (
            <tr key={index}><td className="data-preview-row-number">{start + offset + 1}</td>{headers.map((header) => <td key={header} title={displayValue(row[header])}>{displayValue(row[header]) || '—'}</td>)}</tr>
          ))}{!rows.length && <tr><td colSpan={headers.length + 1}>No matching rows</td></tr>}</tbody>
        </table>
      </div>
      {rows.length > PAGE_SIZE && <div className="data-preview-pagination">
        <span>Rows {(start + 1).toLocaleString()}–{Math.min(start + PAGE_SIZE, rows.length).toLocaleString()} of {rows.length.toLocaleString()}</span>
        <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</button>
        <span>Page {currentPage + 1} of {pageCount.toLocaleString()}</span>
        <button type="button" disabled={currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)}>Next</button>
      </div>}
    </section>
  );
};
