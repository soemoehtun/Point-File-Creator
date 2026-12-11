import React from 'react';

export const ColumnsTab = ({
  headers,
  mapping,
  setMapping,
  popupHeaders,
}) => {
  const coordinateFields = [
    { key: 'SiteName', label: 'Point Name Column', desc: 'Optional label', optional: true },
    { key: 'Longitude', label: 'Longitude Column', desc: 'Point longitude in decimal degrees' },
    { key: 'Latitude', label: 'Latitude Column', desc: 'Point latitude in decimal degrees' },
  ];

  const handleFieldChange = (key, value) => {
    setMapping((prev) => ({ ...prev, [key]: value }));
  };

  const togglePopupCol = (col) => {
    setMapping((prev) => {
      const currentList = prev.sitePopupCols || [];
      const exists = currentList.includes(col);
      const updated = exists ? currentList.filter((c) => c !== col) : [...currentList, col];
      return { ...prev, sitePopupCols: updated };
    });
  };

  const selectAllPopupCols = () => {
    setMapping((prev) => ({
      ...prev,
      sitePopupCols: [...popupHeaders],
    }));
  };

  const deselectAllPopupCols = () => {
    setMapping((prev) => ({
      ...prev,
      sitePopupCols: [],
    }));
  };

  return (
    <div className="panel-enter coordinate-panel">
      <div className="sidebar-section intro-section">
        <div className="section-kicker intro-step">STEP 02</div>
        <h1>Configure coordinate fields.</h1>
        <p>Map your columns to set point names and geographic coordinates.</p>
      </div>


      {/* Mandatory Mappings */}
      <div className="sidebar-section border-top">
        <div className="section-kicker" style={{ fontSize: '8.5px', marginBottom: '12px' }}>
          POINT COLUMNS
        </div>

        <div className="field-list" style={{ display: 'flex', flexDirection: 'column', gap: '12px', paddingTop: 0 }}>
          {coordinateFields.map((field) => (
            <div key={field.key} className="form-group">
              <div className="mapping-label">
                <label htmlFor={`mapping-${field.key}`} className="field-label" style={{ margin: 0 }}>
                  {field.label} {!field.optional && <b>*</b>}
                </label>
                <span style={{ fontSize: '8px', color: 'var(--theme-muted, #849692)' }}>{field.desc}</span>
              </div>
              <select
                id={`mapping-${field.key}`}
                className={`field-control ${!field.optional && !mapping[field.key] ? 'unmapped' : ''}`}
                value={mapping[field.key] || ''}
                onChange={(e) => handleFieldChange(field.key, e.target.value)}
              >
                <option value="">Select column...</option>
                {headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>

      {/* Popup Data Fields */}
      <div className="sidebar-section border-top">
        <div className="section-kicker" style={{ fontSize: '8.5px', marginBottom: '8px' }}>
          MAP POPUP DATA FIELDS
        </div>

        {/* Site Popup Fields */}
        <div style={{ marginBottom: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span className="field-label" style={{ margin: 0 }}>Point Popup Info</span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={selectAllPopupCols}
                className="cat-reset"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={deselectAllPopupCols}
                className="cat-reset"
              >
                Clear
              </button>
            </div>
          </div>
          <div className="check-list-wrap">
            {!popupHeaders.length && <div className="popup-fields-empty">Import a file to select fields.</div>}
            {popupHeaders.map((col) => {
              const checked = (mapping.sitePopupCols || []).includes(col);
              return (
                <label key={`site-${col}`} className="check-row">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePopupCol(col)}
                  />
                  <span>{col}</span>
                </label>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
};
