import React from 'react';
import { createRoot } from 'react-dom/client';
import MonitorAlertRow from '../src/ui/MonitorAlertRow';
import { mergeAlerts } from '../src/util/alertUtils';
import '../src/sass/main.scss';

const root = createRoot(document.getElementById('root'));
window.showAlerts = (
  paused = false,
  orientation = 'static',
  text = 'A'.repeat(100),
  platforms = ['A', 'B'],
  swedish = 'Original',
  height = 90,
) => {
  const stationAlerts = platforms.map(() => ({
    id: 'notice',
    alertHeaderText: text,
    alertHeaderTextTranslations: [{ language: 'sv', text: swedish }],
  }));
  const alerts = mergeAlerts([], stationAlerts);
  root.render(
    <div
      className="main-content-container preview"
      data-platform={platforms[0]}
      data-swedish={swedish}
    >
      <div className={`monitor-container ${paused ? 'map-paused' : ''}`}>
        <div className="grid">
          <div className="grid-rows rows4" style={{ height }}>
            <MonitorAlertRow
              alerts={alerts}
              languages={['fi']}
              alertOrientation={orientation}
              paused={paused}
            />
          </div>
        </div>
      </div>
    </div>,
  );
};
