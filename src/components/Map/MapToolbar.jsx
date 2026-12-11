import React, { useState, useRef, useEffect, useMemo, useLayoutEffect } from 'react';
import { Search, X } from 'lucide-react';
import { getMappedPoints } from '../../utils/points';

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
        <select
          aria-label="Filter column"
          value={filterColumn}
          onChange={(e) => {
            setFilterColumn(e.target.value);
            setFilterValue('');
          }}
        >
          <option value="">All columns</option>
          {headers.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>

        {filterColumn && (
          <select
            aria-label="Filter value"
            value={filterValue}
            onChange={(e) => setFilterValue(e.target.value)}
          >
            <option value="">Any value</option>
            {uniqueFilterValues.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        )}
      </div>

      </div>
    </div>
  );
};
