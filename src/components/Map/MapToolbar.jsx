import React, { useState, useRef, useEffect, useMemo, useLayoutEffect } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { getMappedPoints } from '../../utils/points';

const ToolbarFilterSelect = ({ ariaLabel, value, onChange, placeholder, options }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const selectValue = (next) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <div className="toolbar-filter-select" ref={wrapRef}>
      <button
        type="button"
        className={`toolbar-filter-trigger${open ? ' is-open' : ''}${value ? ' has-value' : ''}`}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="toolbar-filter-label" title={value || placeholder}>
          {value || placeholder}
        </span>
        <ChevronDown size={13} className="toolbar-filter-chevron" aria-hidden="true" />
      </button>

      {open && (
        <div className="toolbar-filter-menu custom-scroll" role="listbox" aria-label={ariaLabel}>
          <button
            type="button"
            role="option"
            aria-selected={value === ''}
            className={`toolbar-filter-option${value === '' ? ' is-selected' : ''}`}
            onClick={() => selectValue('')}
          >
            {placeholder}
          </button>
          {options.map((opt) => (
            <button
              key={opt}
              type="button"
              role="option"
              aria-selected={value === opt}
              className={`toolbar-filter-option${value === opt ? ' is-selected' : ''}`}
              onClick={() => selectValue(opt)}
            >
              {opt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const MapToolbar = ({
  searchTerm,
  setSearchTerm,
  headers,
  filterColumn,
  setFilterColumn,
  filterValue,
  setFilterValue,
  uniqueFilterValues,
  filteredData,
  mapping,
  onSelectSite,
}) => {
  const [theme] = useState(() => {
    try { return localStorage.getItem('kmz-theme') === 'dark' ? 'dark' : 'light'; }
    catch { return 'light'; }
  });
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('kmz-theme', theme); } catch { /* Storage may not be available. */ }
  }, [theme]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const containerRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Search locates points without filtering the map.
  const { searchResults, totalMatches } = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term || !filteredData.length) return { searchResults: [], totalMatches: 0 };

    const matches = [];
    let total = 0;
    for (const point of getMappedPoints(filteredData, mapping)) {
      if (!point.name.toLowerCase().includes(term)) continue;
      if (matches.length < 30) matches.push(point);
      total++;
    }
    return { searchResults: matches, totalMatches: total };
  }, [searchTerm, filteredData, mapping]);

  const handleSelect = (item) => {
    setSearchTerm(item.name);
    setIsDropdownOpen(false);
    onSelectSite?.(item);
  };

  return (
    <div className="map-toolbar map-toolbar-minimal">
      <div className="toolbar-search-group" role="group" aria-label="Search and filter">
      {/* Search Input Box */}
      <div className="map-search" ref={containerRef} style={{ position: 'relative' }}>
        <Search size={15} className="toolbar-search-icon" aria-hidden="true" />
        <input
          type="text"
          aria-label="Search points"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setIsDropdownOpen(true);
          }}
          onFocus={() => setIsDropdownOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (searchResults.length > 0) {
                handleSelect(searchResults[0]);
              }
            } else if (e.key === 'Escape') {
              setIsDropdownOpen(false);
            }
          }}
          placeholder="Search points…"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              setIsDropdownOpen(false);
            }}
            aria-label="Clear search"
          >
            <X size={13} />
          </button>
        )}

        {/* Dropdown Suggestions */}
        {isDropdownOpen && searchTerm.trim() && searchResults.length > 0 && (
          <div className="search-dropdown" aria-label="Search results">
            <div className="search-dropdown-heading"><span>Search results</span><span>{totalMatches.toLocaleString()} {totalMatches === 1 ? 'match' : 'matches'}</span></div>
            {searchResults.map((item) => (
              <button type="button"
                key={item.key}
                className="search-dropdown-item"
                onClick={() => handleSelect(item)}
              >
                <span className="search-dropdown-info">
                  <span className="search-dropdown-title">{item.name}</span>
                </span>
                {item.lat !== null && item.lon !== null && (
                  <small className="search-dropdown-coords">
                    {item.lat.toFixed(4)}, {item.lon.toFixed(4)}
                  </small>
                )}
              </button>
            ))}
            {searchResults.length >= 30 && (
              <div className="search-dropdown-footer">
                Showing first 30 suggestions
              </div>
            )}
          </div>
        )}
      </div>

      <div className="toolbar-divider"></div>

      {/* Column Filter Selector */}
      <div className="status-filter">
        <ToolbarFilterSelect
          ariaLabel="Filter column"
          value={filterColumn}
          placeholder="All columns"
          options={headers}
          onChange={(next) => {
            setFilterColumn(next);
            setFilterValue('');
          }}
        />

        {filterColumn && (
          <ToolbarFilterSelect
            ariaLabel="Filter value"
            value={filterValue}
            placeholder="Any value"
            options={uniqueFilterValues}
            onChange={(next) => setFilterValue(next)}
          />
        )}
      </div>

      </div>
    </div>
  );
};
