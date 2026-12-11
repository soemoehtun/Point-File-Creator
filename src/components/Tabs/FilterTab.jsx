import React from 'react';
import { Play, Download, Trash2 } from 'lucide-react';

export const FilterTab = ({
  dataLength,
  isDrawing,
  drawProgress,
  hasDrawn,
  originalMode,
  hasOriginalGIS,
  onRestoreOriginal,
  onCalculateAndDraw,
  onExportKMZ,
  exportProgress,
  exportError,
  onClearData,
}) => {
  return (
    <div className="panel-enter export-panel">
      <div className="sidebar-section intro-section">
        <div className="section-kicker intro-step">STEP 04</div>
        <h1>Draw and export points.</h1>
        <p>Preview your points on the map and download them as a Google Earth KMZ.</p>
      </div>


      <div className="sidebar-section border-top">
        <div className="section-kicker" style={{ fontSize: '8.5px', marginBottom: '14px' }}>
          ACTIONS & EXPORT
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {hasOriginalGIS && <div style={{ fontSize: '9px', color: 'var(--theme-muted, #395652)' }}>
            {originalMode ? 'Showing imported points and their available styles.' : <button type="button" className="action-button" onClick={onRestoreOriginal}>Restore Imported Points</button>}
          </div>}
          {/* Draw Points Button */}
          <button
            type="button"
            className="action-button action-blue"
            disabled={dataLength === 0 || isDrawing || Boolean(exportProgress)}
            onClick={onCalculateAndDraw}
          >
            <Play size={14} />
            {isDrawing ? 'Drawing Points…' : hasDrawn ? 'Redraw Points' : 'Draw Points'}
          </button>

          {/* Progress bar */}
          {isDrawing && (
            <div className="progress-row">
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${drawProgress}%` }}
                ></div>
              </div>
              <span className="progress-pct">{drawProgress}%</span>
            </div>
          )}

          {/* Export KMZ Button */}
          <button
            type="button"
            className="action-button action-green"
            disabled={dataLength === 0 || Boolean(exportProgress)}
            onClick={onExportKMZ}
            style={{ marginTop: '4px' }}
          >
            <Download size={14} />
            <span>{exportProgress ? 'Exporting KMZ…' : 'Export Point KMZ'}</span>
          </button>

          {exportProgress && <div role="status" aria-live="polite">
            <div className="progress-row">
              <div className="progress-track" role="progressbar" aria-label={exportProgress.phase} aria-valuemin={0} aria-valuemax={100} aria-valuenow={exportProgress.percent}>
                <div className="progress-fill" style={{ width: `${exportProgress.percent}%` }} />
              </div>
              <span className="progress-pct">{exportProgress.percent}%</span>
            </div>
            <p className="field-help">{exportProgress.phase}</p>
          </div>}
          {exportError && <p role="alert" className="kmz-export-error">{exportError}</p>}

          {/* Clear Session Button */}
          <button
            type="button"
            className="action-button action-red"
            disabled={dataLength === 0 || Boolean(exportProgress)}
            onClick={onClearData}
            style={{ marginTop: '6px' }}
          >
            <Trash2 size={14} />
            <span>Clear Session</span>
          </button>
        </div>
      </div>
    </div>
  );
};
