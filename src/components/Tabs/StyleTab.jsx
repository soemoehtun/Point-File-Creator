import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { IconPicker } from '../Modal/IconPicker';
import { MarkerIconPreview } from '../MarkerIconPreview';

export const StyleTab = ({
  baseMap = 'satellite',
  setBaseMap,
  defaultSiteColor = '#22c55e',
  siteColorMode = 'default',
  setSiteColorMode,
  globalIconScale,
  setGlobalIconScale,
  siteIcon,
  onSiteIconChange,
  siteCategoryIcons = {},
  onCategoryIconChange,
  mapping,
  setMapping,
  headers = [],
  legends,
  visibility,
  setVisibility,
}) => {
  const [iconPickerTarget, setIconPickerTarget] = useState(null);
  const [siteColorSearch, setSiteColorSearch] = useState('');
  const filteredSiteColorCats = Object.keys(legends.siteColor || {}).filter((k) =>
    k.toLowerCase().includes(siteColorSearch.toLowerCase())
  );

  return (
    <div className="panel-enter style-panel">
      <section className="sidebar-section intro-section compact">
        <div className="section-kicker intro-step">STEP 03</div>
        <h1>Customize point markers.</h1>
        <p>Choose icons and colors for your points.</p>
      </section>

      {/* POINT MARKERS */}
      <section className="sidebar-section border-top">
        <div className="section-kicker" style={{ fontSize: '8.5px', marginBottom: '10px' }}>
          POINT MARKERS
        </div>

        <IconPicker
          isOpen={iconPickerTarget !== null}
          onClose={() => setIconPickerTarget(null)}
          currentIcon={iconPickerTarget?.category !== undefined
            ? { ...siteIcon, ...siteCategoryIcons[iconPickerTarget.category], color: siteCategoryIcons[iconPickerTarget.category]?.color || legends.siteColor?.[iconPickerTarget.category] || '#ffffff', scale: siteCategoryIcons[iconPickerTarget.category]?.scale ?? 1 }
            : { ...siteIcon, color: defaultSiteColor, scale: globalIconScale }}
          onSelect={(config) => {
            if (iconPickerTarget?.category !== undefined) onCategoryIconChange(iconPickerTarget.category, config);
            else onSiteIconChange(config);
          }}
        />

        {/* 2-Way Mode Toggle */}
        <div className="analysis-box" style={{ marginBottom: '14px' }}>
          <div className="analysis-tablist" role="tablist" aria-label="Site marker mode">
            <button
              type="button"
              role="tab"
              aria-selected={siteColorMode === 'default'}
              className={`analysis-tab ${siteColorMode === 'default' ? 'active' : ''}`}
              onClick={() => setSiteColorMode('default')}
            >
              <span>Single Color</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={siteColorMode === 'category'}
              className={`analysis-tab ${siteColorMode === 'category' ? 'active' : ''}`}
              onClick={() => setSiteColorMode('category')}
            >
              <span>Categorized</span>
            </button>
          </div>
        </div>

        {siteColorMode === 'default' && (
          <>
            <button type="button" className="site-icon-selector marker-icon-control" aria-label="Choose point marker icon" onClick={() => setIconPickerTarget({})}>
              {siteIcon?.type === 'ge_icon'
                ? <MarkerIconPreview url={siteIcon.url} color={defaultSiteColor} label={siteIcon.name || 'Selected marker'} />
                : <span className="site-icon-circle" style={{ background: siteIcon?.type === 'none' ? 'transparent' : defaultSiteColor, borderStyle: siteIcon?.type === 'none' ? 'dashed' : 'solid' }} />}
              <span><strong>{siteIcon?.type === 'none' ? 'No Icon' : siteIcon?.name || 'Point Marker'}</strong><small>{siteIcon?.type === 'none' ? 'Site marker hidden' : 'Choose marker icon'}</small></span>
              <span className="site-icon-change">Change…</span>
            </button>
          </>
        )}

        {/* BY CATEGORY MODE */}
        {siteColorMode === 'category' && (
          <div>
            <div className="setting-pair">
              <label>
                Marker Icon Column
                <span>Customize marker icons and colors by category</span>
              </label>
              <select
                className="field-control"
                aria-label="Marker icon column"
                title={mapping?.SiteColorColumn || 'Select column…'}
                value={mapping?.SiteColorColumn || ''}
                onChange={(e) => { setSiteColorSearch(''); setMapping((prev) => ({ ...prev, SiteColorColumn: e.target.value })); }}
              >
                <option value="">Select column…</option>
                {headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            {mapping?.SiteColorColumn ? (
              <div style={{ marginTop: '10px' }}>
                {Object.keys(legends.siteColor || {}).length > 5 && (
                  <div style={{ position: 'relative', marginBottom: '6px' }}>
                    <input
                      type="text"
                      className="field-control"
                      placeholder="Search categories..."
                      value={siteColorSearch}
                      onChange={(e) => setSiteColorSearch(e.target.value)}
                      style={{ height: '26px', fontSize: '9px', paddingLeft: '22px' }}
                    />
                    <Search
                      size={11}
                      style={{ position: 'absolute', left: '7px', top: '7px', color: 'var(--theme-muted, #82938f)' }}
                    />
                  </div>
                )}
                <div style={{ maxHeight: '160px', overflowY: 'auto' }}>
                  {filteredSiteColorCats.length === 0 ? (
                    <div style={{ fontSize: '9px', color: 'var(--theme-muted, #888)', fontStyle: 'italic', padding: '6px' }}>
                      No categories found in column
                    </div>
                  ) : (
                    filteredSiteColorCats.map((val) => (
                      <div key={val} className="cat-row">
                        <span className="cat-name" title={val}>
                          {val}
                        </span>
                        <button
                          type="button"
                          className="category-marker-picker"
                          aria-label={`Choose icon for ${val}`}
                          title={`Choose icon for ${val}`}
                          onClick={() => setIconPickerTarget({ category: val })}
                        >
                          {(siteCategoryIcons[val] || siteIcon)?.type === 'ge_icon'
                            ? <MarkerIconPreview url={(siteCategoryIcons[val] || siteIcon).url} color={siteCategoryIcons[val]?.color || legends.siteColor?.[val] || '#ffffff'} size={22} />
                            : <span className="category-marker-dot" style={{ background: legends.siteColor[val] || defaultSiteColor }} />}
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9M16 4l4 4L8 20H4v-4z" /></svg>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </section>

      {/* MAP DISPLAY & VISIBILITY */}
      <section className="sidebar-section border-top">
        <div className="section-kicker" style={{ fontSize: '8.5px', marginBottom: '12px' }}>
          MAP DISPLAY &amp; VISIBILITY
        </div>

        {/* Global Marker Scale Slider */}
        <div className="range-setting" style={{ marginTop: '4px' }}>
          <div>
            <label htmlFor="style-marker-scale">Marker scale</label>
            <span>{globalIconScale.toFixed(1)}×</span>
          </div>
          <input
            id="style-marker-scale"
            type="range"
            min="0.1"
            max="2.5"
            step="0.1"
            value={globalIconScale}
            onChange={(e) => setGlobalIconScale(parseFloat(e.target.value))}
          />
        </div>

        {/* Layer Visibility Toggles */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            borderTop: '1px solid var(--theme-field-border, #eef3f1)',
            paddingTop: '14px',
          }}
        >
          {[
            { id: 'siteLabels', label: 'Point Labels', desc: 'Always show point names beside markers' },
            { id: 'legend', label: 'Map Legend', desc: 'Show point marker legend on the map' },
          ].map((opt) => (
            <label key={opt.id} className="check-row" style={{ marginTop: 0, padding: '2px 0' }}>
              <input
                type="checkbox"
                checked={visibility[opt.id]}
                onChange={(e) =>
                  setVisibility((prev) => ({ ...prev, [opt.id]: e.target.checked }))
                }
              />
              <span>
                <strong>{opt.label}</strong>
                <small>{opt.desc}</small>
              </span>
            </label>
          ))}
        </div>
      </section>

      {/* BASE MAP SWITCHER */}
      {setBaseMap && (
        <section className="sidebar-section border-top">
          <div className="section-kicker" style={{ fontSize: '8.5px', marginBottom: '10px' }}>
            BASE MAP
          </div>
          <div className="analysis-box">
            <div className="analysis-tablist" role="tablist" aria-label="Base map style">
              {[
                { id: 'satellite', label: 'Sat' },
                { id: 'osm', label: 'OSM' },
                { id: 'terrain', label: 'Ter' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={baseMap === opt.id}
                  className={`analysis-tab ${baseMap === opt.id ? 'active' : ''}`}
                  onClick={() => setBaseMap(opt.id)}
                >
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
